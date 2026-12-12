import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { query, getClient } from '../config/db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_in_production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const OTP_TTL_MINUTES = 15;
const MAX_OTP_ATTEMPTS = 5;

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      partnerId: user.partner_id || null,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function getOtpSecret() {
  return process.env.RESET_OTP_SECRET || JWT_SECRET;
}

function hashOtp(otp) {
  return crypto
    .createHmac('sha256', getOtpSecret())
    .update(String(otp).trim())
    .digest('hex');
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function normalizeIdentifier(raw) {
  const value = String(raw || '').trim();
  const digitsOnly = value.replace(/\D/g, '');
  const isEmail = value.includes('@');
  return {
    raw: value,
    email: isEmail ? value.toLowerCase() : null,
    phone: !isEmail && digitsOnly.length >= 7 ? digitsOnly : null,
  };
}

async function findUserByIdentifier(identifierStr, dbQuery = query) {
  const { email, phone, raw } = normalizeIdentifier(identifierStr);
  if (!raw) return null;

  const { rows } = await dbQuery(
    `
    SELECT id, full_name, email, phone, password_hash, role, is_active
    FROM users
    WHERE ($1::text IS NOT NULL AND LOWER(email) = $1)
       OR ($2::text IS NOT NULL AND REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g') = $2)
    LIMIT 1;
    `,
    [email, phone]
  );

  return rows[0] || null;
}

let cachedTransporter = null;

function getMailTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number.parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE === 'true';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
  }

  return cachedTransporter;
}

function formatFromHeader() {
  const senderEmail = process.env.SMTP_USER;
  const rawFrom = String(process.env.MAIL_FROM || '').trim();
  if (!rawFrom) return senderEmail;
  if (rawFrom.includes('<') && rawFrom.includes('>')) return rawFrom;
  return `"${rawFrom.replace(/"/g, '')}" <${senderEmail}>`;
}

async function dispatchResetOtp({ user, otp }) {
  if (process.env.NODE_ENV !== 'production') {
    console.info(
      `[DEV ONLY] Password reset OTP for user #${user.id} (${user.email || user.phone}): ${otp}`
    );
  }

  const transporter = getMailTransporter();

  if (user.email && transporter) {
    try {
      await transporter.sendMail({
        from: formatFromHeader(),
        to: user.email,
        subject: 'Your UrbanService Password Reset Code',
        text: `Your password reset OTP is ${otp}. It is valid for 15 minutes.`,
        html: `
          <p>Hello ${user.full_name || 'User'},</p>
          <p>Your UrbanService password reset code is <strong>${otp}</strong>.</p>
          <p>This code expires in 15 minutes. If you did not request a reset, ignore this email.</p>
        `,
      });
    } catch (mailErr) {
      console.error('Failed to send password reset email:', mailErr.message);
      throw mailErr;
    }
    return;
  }

  if (user.phone && process.env.SMS_WEBHOOK_URL) {
    const res = await fetch(process.env.SMS_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.SMS_WEBHOOK_TOKEN
          ? { Authorization: `Bearer ${process.env.SMS_WEBHOOK_TOKEN}` }
          : {}),
      },
      body: JSON.stringify({
        phone: user.phone,
        otp,
        message: `Your UrbanService password reset OTP is ${otp}. Valid for 15 minutes.`,
      }),
    });

    if (!res.ok) {
      throw new Error(`SMS provider responded with status ${res.status}`);
    }
  }
}

/**
 * POST /api/auth/register
 * Body: { full_name, email, phone, password, role?, zone_id?, service_category? }
 */
export async function register(req, res, next) {
  const client = await getClient();
  let inTx = false;

  try {
    const {
      full_name,
      email,
      phone,
      password,
      role = 'CUSTOMER',
      zone_id,
      service_category,
      skills,
      experience_years,
    } = req.body;

    if (!full_name || !email || !phone || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    const normalizedRole = role === 'PARTNER' ? 'PARTNER' : 'CUSTOMER';
    if (normalizedRole === 'PARTNER' && (!zone_id || !service_category)) {
      return res.status(400).json({
        error: 'Service zone and primary category are required for partner registration',
      });
    }

    await client.query('BEGIN');
    inTx = true;

    const existing = await client.query(
      `SELECT id FROM users WHERE email = $1 OR phone = $2 LIMIT 1;`,
      [email.trim().toLowerCase(), phone.trim()]
    );
    if (existing.rowCount > 0) {
      await client.query('ROLLBACK');
      inTx = false;
      return res.status(409).json({ error: 'Email or phone already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userRes = await client.query(
      `
      INSERT INTO users (full_name, email, phone, password_hash, role)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, full_name, email, phone, role;
      `,
      [full_name.trim(), email.trim().toLowerCase(), phone.trim(), passwordHash, normalizedRole]
    );
    const user = userRes.rows[0];

    let partnerProfile = null;
    if (normalizedRole === 'PARTNER') {
      const selectedSkills =
        Array.isArray(skills) && skills.length > 0
          ? skills.map((s) => String(s).trim()).filter(Boolean)
          : service_category
            ? [String(service_category).trim()]
            : [];

      const primaryCategory = selectedSkills[0] || '';

      const profileRes = await client.query(
        `
        INSERT INTO partner_profiles (user_id, kyc_status, is_online, experience_years, bio)
        VALUES ($1, 'PENDING', FALSE, $2, $3)
        RETURNING id, kyc_status, is_online, experience_years;
        `,
        [
          user.id,
          Number(experience_years) || 1,
          primaryCategory ? `Primary category: ${primaryCategory}` : null,
        ]
      );
      partnerProfile = profileRes.rows[0];

      if (zone_id) {
        await client.query(
          `
          INSERT INTO partner_zones (partner_id, zone_id)
          VALUES ($1, $2)
          ON CONFLICT DO NOTHING;
          `,
          [partnerProfile.id, Number.parseInt(zone_id, 10)]
        );
      }

      for (const category of selectedSkills) {
        await client.query(
          `
          INSERT INTO partner_skills (partner_id, category)
          VALUES ($1, $2)
          ON CONFLICT DO NOTHING;
          `,
          [partnerProfile.id, category]
        );
      }
    }

    await client.query('COMMIT');
    inTx = false;

    const token = signToken({
      ...user,
      partner_id: partnerProfile?.id || null,
    });

    return res.status(201).json({
      token,
      user: {
        ...user,
        partner_id: partnerProfile?.id || null,
        kyc_status: partnerProfile?.kyc_status || null,
        is_verified: partnerProfile?.kyc_status === 'VERIFIED',
      },
    });
  } catch (err) {
    if (inTx) {
      await client.query('ROLLBACK').catch(() => {});
    }
    next(err);
  } finally {
    client.release();
  }
}

/**
 * POST /api/auth/login
 * Body: { identifier (email or phone), password }
 */
export async function login(req, res, next) {
  try {
    const identifier = String(req.body.identifier || req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/phone and password are required' });
    }

    const { rows } = await query(
      `
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.phone,
        u.password_hash,
        u.role,
        u.is_active,
        pp.id AS partner_id,
        pp.kyc_status,
        pp.is_online
      FROM users u
      LEFT JOIN partner_profiles pp ON pp.user_id = u.id
      WHERE LOWER(u.email) = $1 OR u.phone = $2
      LIMIT 1;
      `,
      [identifier, identifier]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signToken(user);
    const { password_hash, ...safeUser } = user;

    return res.status(200).json({
      token,
      user: safeUser,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/forgot-password
 * Body: { identifier }
 */
export async function forgotPassword(req, res, next) {
  try {
    const identifier = String(req.body?.identifier || '').trim();
    if (!identifier) {
      return res.status(400).json({
        error: 'Please provide your registered email or phone number.',
      });
    }

    const user = await findUserByIdentifier(identifier);

    if (user && user.is_active !== false) {
      const otp = generateSixDigitOtp();
      const otpHash = hashOtp(otp);
      const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

      await query(
        `
        UPDATE password_reset_otps
        SET used_at = NOW()
        WHERE user_id = $1 AND used_at IS NULL;
        `,
        [user.id]
      );

      await query(
        `
        INSERT INTO password_reset_otps (user_id, otp_hash, expires_at)
        VALUES ($1, $2, $3);
        `,
        [user.id, otpHash, expiresAt]
      );

      await dispatchResetOtp({ user, otp });
    }

    return res.status(200).json({
      message:
        'If an account exists for that email or phone number, a 6-digit reset code has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/reset-password
 * Body: { identifier, otp, new_password }
 */
export async function resetPassword(req, res, next) {
  const client = await getClient();
  let inTx = false;

  try {
    const identifier = String(req.body?.identifier || '').trim();
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.new_password || '');

    if (!identifier || !otp || !newPassword) {
      return res.status(400).json({
        error: 'identifier, otp, and new_password are required.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        error: 'New password must be at least 6 characters.',
      });
    }

    await client.query('BEGIN');
    inTx = true;

    const user = await findUserByIdentifier(identifier, (sql, params) =>
      client.query(sql, params)
    );

    if (!user || user.is_active === false) {
      await client.query('ROLLBACK');
      inTx = false;
      return res.status(400).json({
        error: 'Invalid or expired reset code.',
      });
    }

    const tokenRes = await client.query(
      `
      SELECT id, otp_hash, expires_at, attempts
      FROM password_reset_otps
      WHERE user_id = $1
        AND used_at IS NULL
      ORDER BY created_at DESC, id DESC
      LIMIT 1
      FOR UPDATE;
      `,
      [user.id]
    );

    const tokenRow = tokenRes.rows[0];
    if (!tokenRow) {
      await client.query('ROLLBACK');
      inTx = false;
      return res.status(400).json({
        error: 'Invalid or expired reset code.',
      });
    }

    if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
      await client.query(
        `UPDATE password_reset_otps SET used_at = NOW() WHERE id = $1;`,
        [tokenRow.id]
      );
      await client.query('COMMIT');
      inTx = false;
      return res.status(400).json({
        error: 'Reset code has expired. Please request a new code.',
      });
    }

    if (Number(tokenRow.attempts) >= MAX_OTP_ATTEMPTS) {
      await client.query(
        `UPDATE password_reset_otps SET used_at = NOW() WHERE id = $1;`,
        [tokenRow.id]
      );
      await client.query('COMMIT');
      inTx = false;
      return res.status(429).json({
        error: 'Too many invalid attempts. Please request a new reset code.',
      });
    }

    const submittedHash = hashOtp(otp);
    const a = Buffer.from(submittedHash, 'utf8');
    const b = Buffer.from(String(tokenRow.otp_hash), 'utf8');
    const matches = a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!matches) {
      await client.query(
        `
        UPDATE password_reset_otps
        SET attempts = attempts + 1
        WHERE id = $1;
        `,
        [tokenRow.id]
      );
      await client.query('COMMIT');
      inTx = false;
      return res.status(400).json({
        error: 'Invalid reset code.',
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await client.query(
      `
      UPDATE users
      SET password_hash = $1
      WHERE id = $2;
      `,
      [passwordHash, user.id]
    );

    await client.query(
      `
      UPDATE password_reset_otps
      SET used_at = NOW()
      WHERE id = $1;
      `,
      [tokenRow.id]
    );

    await client.query('COMMIT');
    inTx = false;

    return res.status(200).json({
      message: 'Password updated successfully. You can now sign in.',
    });
  } catch (err) {
    if (inTx) {
      await client.query('ROLLBACK').catch(() => {});
    }
    next(err);
  } finally {
    client.release();
  }
}

/**
 * GET /api/auth/me
 */
export async function getCurrentUser(req, res) {
  return res.status(200).json({ user: req.user });
}