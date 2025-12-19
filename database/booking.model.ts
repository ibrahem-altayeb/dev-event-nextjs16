import mongoose from 'mongoose';

// Strongly-typed Booking document interface
export interface BookingDocument extends mongoose.Document {
  eventId: mongoose.Types.ObjectId;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

export type BookingModel = mongoose.Model<BookingDocument>;

// Simple email validation regex (reasonable for production-level checks without external deps)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BookingSchema = new mongoose.Schema<BookingDocument>(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    email: { type: String, required: true, trim: true },
  },
  {
    timestamps: true,
    strict: true,
  }
);

// Index eventId for faster lookups by event
BookingSchema.index({ eventId: 1 });

// Pre-save hook: validate email format and verify referenced Event exists
BookingSchema.pre<BookingDocument>('save', async function () {
  if (typeof this.email !== 'string' || !EMAIL_REGEX.test(this.email)) {
    throw new Error('Invalid email format');
  }

  // Verify the referenced Event exists - use the registered model to avoid circular import issues
  const EventModel = mongoose.model('Event');
  const exists = await EventModel.exists({ _id: this.eventId });
  if (!exists) {
    throw new Error('Referenced eventId does not exist');
  }
});

// Export model (reuse existing model if present to avoid recompilation issues in dev)
const Booking = (mongoose.models.Booking as BookingModel) || mongoose.model<BookingDocument, BookingModel>('Booking', BookingSchema);

export default Booking;
