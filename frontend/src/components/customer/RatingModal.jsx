import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Rating,
  TextField,
  Typography,
  Stack,
  Alert,
  Box,
} from '@mui/material';
import axiosClient from '../../api/axiosClient';

const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

export default function RatingModal({ booking, open, onClose, onReviewSubmitted }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!booking) return null;

  const handleClose = () => {
    setError('');
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!rating || rating < 1 || rating > 5) {
      setError('Please select a star rating between 1 and 5.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axiosClient.post('/reviews', {
        booking_id: booking.id,
        rating,
        comment: comment.trim(),
      });
      setComment('');
      onReviewSubmitted?.(data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not submit your review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>Rate Your Service Experience</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>
                {booking.service_title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Partner: <strong>{booking.partner_name}</strong> ({booking.booking_code})
              </Typography>
            </Box>

            {error && <Alert severity="error">{error}</Alert>}

            <Stack alignItems="center" spacing={1} py={1}>
              <Rating
                name="service-rating"
                size="large"
                value={rating}
                onChange={(_, newValue) => {
                  if (newValue) setRating(newValue);
                }}
              />
              <Typography variant="body2" color="primary.main" fontWeight={600}>
                {RATING_LABELS[rating] || ''}
              </Typography>
            </Stack>

            <TextField
              label="Share feedback (optional)"
              multiline
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Punctuality, cleanliness, service quality..."
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} color="inherit" disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit Rating'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}