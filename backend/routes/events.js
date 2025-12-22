const express = require('express');
const router = express.Router();
const Event = require('../models/Event');
const Booking = require('../models/Booking');
const User = require('../models/User');     
const Message = require('../models/Message'); 
const auth = require('../middleware/auth');
const sgMail = require('@sendgrid/mail');
const qrcode = require('qrcode');           

// Configure SendGrid
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

// Create event (admin only)
router.post('/', auth('admin'), async (req, res) => {
  try {
    const { title, description, date, seats, venue } = req.body;
    if (!title || !date || !seats || !venue) {
      return res.status(400).json({ msg: 'Title, date, seats, and venue are required' });
    }
    const event = new Event({ title, description, date, seats, venue });
    await event.save();
    res.status(201).json(event);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to create event' });
  }
});

// Get all events
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    const filter = search ? { title: { $regex: search, $options: 'i' } } : {};
    const events = await Event.find(filter);
    res.json(events);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch events' });
  }
});

// Get single event details
router.get('/:id', async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ msg: 'Event not found' });
    res.json(event);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch event' });
  }
});

// Update event (admin only)
router.put('/:id', auth('admin'), async (req, res) => {
  try {
    const updated = await Event.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updated) return res.status(404).json({ msg: 'Event not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to update event' });
  }
});

// Delete event (admin only)
router.delete('/:id', auth('admin'), async (req, res) => {
  try {
    const deleted = await Event.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ msg: 'Event not found' });
    res.json({ msg: 'Event deleted' });
  } catch (err) {
    res.status(500).json({ msg: 'Failed to delete event' });
  }
});

// --- FINAL FIXED BOOKING ROUTE ---
router.post('/book/:id', auth('user'), async (req, res) => {
  try {
    // 1. Get the correct User ID (Handle both cases to be safe)
    const userId = req.user.id || req.user.userId;

    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ msg: 'Event not found' });

    if (event.bookedSeats >= event.seats) return res.status(400).json({ msg: 'No seats available' });

    // Prevent duplicate booking
    const alreadyBooked = await Booking.findOne({ user: userId, event: event._id });
    if (alreadyBooked) return res.status(400).json({ msg: 'You have already booked this event' });

    // Fetch user details for Email
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ msg: 'User not found' });

    // 2. Generate Reliable QR Data (Simple Text Format)
    // This format is much easier for cameras to read than raw JSON
    const qrString = `TICKET CONFIRMED\nEvent: ${event.title}\nRef: ${event._id}\nUser: ${user.name}`;

    const qrCodeUrl = await qrcode.toDataURL(qrString, {
      errorCorrectionLevel: 'H', // High error correction helps if image is small/blurry
      width: 300,                // Ensure high resolution
      color: {
        dark: '#000000',
        light: '#ffffff'         // Force White Background
      }
    });

    // 3. Update Event Seats
    event.bookedSeats += 1;
    await event.save();

    // 4. Save Booking
    const booking = new Booking({
      user: userId,
      event: event._id,
      qrCode: qrCodeUrl
    });
    await booking.save();

    // 5. Send Confirmation Email with QR Attachment
    const base64Data = qrCodeUrl.replace(/^data:image\/png;base64,/, "");

    const msg = {
      to: user.email,
      from: process.env.SENDGRID_FROM_EMAIL,
      subject: `Ticket Confirmed: ${event.title}`,
      text: `Your ticket for ${event.title} is confirmed.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; padding: 20px; border: 1px solid #e0e0e0;">
          <h2 style="color: #e11d48; text-align: center; margin-bottom: 20px;">Booking Confirmed!</h2>
          
          <div style="background-color: #f9f9f9; padding: 20px; border-radius: 8px; text-align: center; border: 2px dashed #e11d48;">
            <h3 style="margin-top: 0; color: #000; font-size: 24px;">${event.title}</h3>
            <p style="color: #444; font-size: 16px;"><strong>Date:</strong> ${new Date(event.date).toLocaleDateString()}</p>
            <p style="color: #444; font-size: 16px;"><strong>Venue:</strong> ${event.venue}</p>
            
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
              <tr>
                <td align="center" style="padding: 20px 0;">
                  <img src="cid:ticket_qr" alt="Ticket QR Code" width="200" height="200" style="display: block; border: 0; outline: none; text-decoration: none;" />
                </td>
              </tr>
            </table>
            
            <p style="color: #666; font-size: 14px; margin-top: 10px;">Scan this code at the entrance.</p>
          </div>
        </div>
      `,
      attachments: [
        {
          content: base64Data,
          filename: "ticket-qr.png",
          type: "image/png",
          disposition: "inline",
          content_id: "ticket_qr"
        }
      ]
    };

    try {
      await sgMail.send(msg);
      console.log('Email sent successfully to', user.email);
    } catch (error) {
      console.error('SendGrid Error:', error);
    }

    res.json({ msg: 'Seat booked', event, booking });
  } catch (err) {
    console.error("Booking Error:", err);
    res.status(500).json({ msg: 'Failed to book event' });
  }
});

// Get bookings of logged-in user
router.get('/bookings/me', auth('user'), async (req, res) => {
  try {
    const userId = req.user.id || req.user.userId;
    const bookings = await Booking.find({ user: userId }).populate('event');
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ msg: 'Failed to fetch bookings' });
  }
});

// Get messages for an event
router.get('/:id/messages', async (req, res) => {
  try {
    const messages = await Message.find({ eventId: req.params.id }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

module.exports = router;