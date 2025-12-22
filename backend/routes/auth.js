const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  const { name, email, password, role } = req.body;
  try {
    let user = await User.findOne({ email });
    if (user) return res.status(400).json({ msg: 'User already exists' });

    user = new User({ 
      name, 
      email, 
      password: await bcrypt.hash(password, 10), 
      role: role || 'user' 
    });
    
    await user.save();
    res.status(201).json({ msg: 'User registered' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

// Login
router.post('/login', async (req, res) => {
  const { email, password, role } = req.body;
  try {
    const user = await User.findOne({ email });
    
    if (!user) return res.status(400).json({ msg: 'Invalid credentials' });

    if (role && user.role !== role) {
      return res.status(400).json({ msg: 'Role mismatch' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ msg: 'Invalid credentials' });

    // --- FIX: Add all user data to payload using standard 'id' ---
    const payload = {
      id: user._id,      // changed from userId to id
      name: user.name,   // Added name
      email: user.email, // Added email
      role: user.role
    };

    const token = jwt.sign(
      payload, 
      process.env.JWT_SECRET, 
      { expiresIn: '24h' }
    );

    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server error');
  }
});

module.exports = router;