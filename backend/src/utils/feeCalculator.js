const round2 = (n) => Number((Number(n) || 0).toFixed(2));

/**
 * Calculates COD service tax, platform commission (10%), GST on commission (18%),
 * and total amount to debit from the unregistered partner's wallet.
 *
 * @param {Object} params
 * @param {number} params.grossAmount - Total amount paid by customer in COD
 * @param {boolean} params.isSec95 - True for Housekeeping/Cleaning
 * @param {boolean} [params.priceIncludesServiceGst=true] - True if grossAmount already includes 18% GST for Sec 9(5)
 * @param {number} [params.commissionRate=10] - Platform commission % (default 10%)
 * @param {number} [params.commissionGstRate=18] - GST % on platform commission (default 18%)
 * @param {number} [params.serviceGstRate=18] - Sec 9(5) GST % (default 18%)
 */
export function calculateBookingFinancials({
  grossAmount,
  isSec95 = false,
  priceIncludesServiceGst = true,
  commissionRate = 10,
  commissionGstRate = 18,
  serviceGstRate = 18,
}) {
  const gross = round2(grossAmount);
  const effectiveServiceGstRate = isSec95 ? Number(serviceGstRate) : 0;

  let taxableServiceAmount = gross;
  let serviceGstAmount = 0;

  if (isSec95 && effectiveServiceGstRate > 0) {
    if (priceIncludesServiceGst) {
      taxableServiceAmount = round2(gross / (1 + effectiveServiceGstRate / 100));
      serviceGstAmount = round2(gross - taxableServiceAmount);
    } else {
      taxableServiceAmount = gross;
      serviceGstAmount = round2((taxableServiceAmount * effectiveServiceGstRate) / 100);
    }
  }

  const totalCustomerPayable = priceIncludesServiceGst
    ? gross
    : round2(taxableServiceAmount + serviceGstAmount);

  const commissionAmount = round2((taxableServiceAmount * Number(commissionRate)) / 100);
  const commissionGstAmount = round2((commissionAmount * Number(commissionGstRate)) / 100);

  // Platform fee (commission + GST on commission)
  const platformFeeTotal = round2(commissionAmount + commissionGstAmount);

  // Total collected from partner's wallet on COD completion:
  // = Platform Commission + GST on Commission + Sec 9(5) Service GST (if Housekeeping)
  const totalPartnerDeduction = round2(platformFeeTotal + serviceGstAmount);
  const partnerNetEarning = round2(totalCustomerPayable - totalPartnerDeduction);

  return {
    is_sec_9_5: Boolean(isSec95),
    gross_amount: totalCustomerPayable,
    taxable_service_amount: taxableServiceAmount,
    service_gst_rate: effectiveServiceGstRate,
    service_gst_amount: serviceGstAmount,
    commission_rate: Number(commissionRate),
    commission_amount: commissionAmount,
    commission_gst_rate: Number(commissionGstRate),
    commission_gst_amount: commissionGstAmount,
    platform_fee: platformFeeTotal, // commission + 18% GST on commission
    total_partner_deduction: totalPartnerDeduction,
    partner_earning: partnerNetEarning,
  };
}