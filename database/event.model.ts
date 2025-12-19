import mongoose from 'mongoose';

// Strongly-typed Event document interface
export interface EventDocument extends mongoose.Document {
  title: string;
  slug: string;
  description: string;
  overview: string;
  image: string;
  venue: string;
  location: string;
  date: string; // ISO date string
  time: string; // normalized HH:mm
  mode: string;
  audience: string;
  agenda: string[];
  organizer: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export type EventModel = mongoose.Model<EventDocument>;

// Utility: create a URL-friendly slug from a title
function slugify(input: string): string {
  return input
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // remove invalid chars
    .replace(/\s+/g, '-') // collapse whitespace
    .replace(/-+/g, '-'); // collapse dashes
}

// Utility: normalize time into HH:mm (24h) format
function normalizeTime(input: string): string {
  const trimmed = input.trim();

  // Accept formats like '2:30 PM', '14:30', '2 PM', '02:30', '2pm'
  const ampmMatch = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (ampmMatch) {
    let hour = parseInt(ampmMatch[1], 10);
    const minute = ampmMatch[2] ? parseInt(ampmMatch[2], 10) : 0;
    const ampm = ampmMatch[3].toLowerCase();
    if (ampm === 'pm' && hour !== 12) hour += 12;
    if (ampm === 'am' && hour === 12) hour = 0;
    return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
  }

  // Accept 24h like '14:30' or '1430'
  const hhmm = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmm) {
    const h = parseInt(hhmm[1], 10);
    const m = parseInt(hhmm[2], 10);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }
  }

  const compact = trimmed.match(/^(\d{3,4})$/);
  if (compact) {
    const s = compact[1];
    const h = parseInt(s.slice(0, s.length - 2), 10);
    const m = parseInt(s.slice(-2), 10);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }
  }

  // If we can't parse, throw to surface invalid input early
  throw new Error(`Invalid time format: "${input}"`);
}

// Schema definition with strict typing and validation
const EventSchema = new mongoose.Schema<EventDocument>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, unique: true },
    description: { type: String, required: true, trim: true },
    overview: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    venue: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    date: { type: String, required: true, trim: true },
    time: { type: String, required: true, trim: true },
    mode: { type: String, required: true, trim: true },
    audience: { type: String, required: true, trim: true },
    agenda: { type: [String], required: true, validate: [(v: string[]) => Array.isArray(v) && v.length > 0, 'Agenda must be a non-empty array'] },
    organizer: { type: String, required: true, trim: true },
    tags: { type: [String], required: true, validate: [(v: string[]) => Array.isArray(v) && v.length > 0, 'Tags must be a non-empty array'] },
  },
  {
    timestamps: true, // automatic createdAt & updatedAt
    strict: true,
  }
);

// Ensure a unique index on the slug for fast lookups and uniqueness enforcement
EventSchema.index({ slug: 1 }, { unique: true });

// Pre-save hook: generate slug when title changes, normalize date and time,
// and validate required string fields are non-empty.
EventSchema.pre<EventDocument>('save', async function () {
  // Validate required string fields are present and non-empty
  const requiredStringFields: Array<keyof EventDocument> = [
    'title',
    'description',
    'overview',
    'image',
    'venue',
    'location',
    'date',
    'time',
    'mode',
    'audience',
    'organizer',
  ];

  for (const field of requiredStringFields) {
    const value = this.get(field as string);
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new Error(`${String(field)} is required and must be a non-empty string`);
    }
  }

  // Validate arrays are non-empty and contain strings
  if (!Array.isArray(this.agenda) || this.agenda.length === 0) {
    throw new Error('agenda is required and must be a non-empty array of strings');
  }
  if (!Array.isArray(this.tags) || this.tags.length === 0) {
    throw new Error('tags is required and must be a non-empty array of strings');
  }

  // Generate or update slug only when title has changed
  if (this.isModified('title')) {
    this.slug = slugify(this.title);
  }

  // Normalize date to ISO format (UTC). Throws if invalid.
  const parsedDate = new Date(this.date);
  if (isNaN(parsedDate.getTime())) {
    throw new Error(`Invalid date value: "${this.date}"`);
  }
  this.date = parsedDate.toISOString();

  // Normalize and validate time into consistent HH:mm format
  this.time = normalizeTime(this.time);
});

// Export model (reuse existing model if present to avoid recompilation issues in dev)
const Event = (mongoose.models.Event as EventModel) || mongoose.model<EventDocument, EventModel>('Event', EventSchema);

export default Event;
