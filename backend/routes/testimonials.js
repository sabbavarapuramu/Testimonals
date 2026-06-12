const express = require('express');
const router = express.Router();
const Testimonial = require('../models/Testimonial');
const upload = require('../middleware/upload');
const { submissionLimiter } = require('../middleware/rateLimiter');
const path = require('path');
const fs = require('fs');

// @route   GET /api/testimonials
// @desc    Get approved testimonials for carousel
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { sort, limit = 20 } = req.query;
    let sortOption = { created_at: -1 };

    if (sort === 'highest_rated') {
      sortOption = { rating: -1, created_at: -1 };
    } else if (sort === 'featured') {
      sortOption = { featured: -1, created_at: -1 };
    }

    const testimonials = await Testimonial.find({ status: 'Approved' })
      .select('-email -__v')
      .sort(sortOption)
      .limit(parseInt(limit));

    res.json({
      success: true,
      count: testimonials.length,
      data: testimonials,
    });
  } catch (error) {
    console.error('Error fetching testimonials:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching testimonials',
    });
  }
});

// @route   POST /api/testimonials
// @desc    Submit a new testimonial (public)
// @access  Public with rate limit
router.post('/', submissionLimiter, upload.single('profile_image'), async (req, res) => {
  try {
    const { customer_name, customer_role, email, review_text, rating } = req.body;

    if (!customer_name || !review_text || !rating) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'Customer name, review text, and rating are required',
      });
    }

    const ratingNum = parseInt(rating);
    if (ratingNum < 1 || ratingNum > 5 || !Number.isInteger(ratingNum)) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'Rating must be an integer between 1 and 5',
      });
    }

    const testimonialData = {
      customer_name: customer_name.trim(),
      customer_role: customer_role ? customer_role.trim() : undefined,
      email: email ? email.trim() : undefined,
      review_text: review_text.trim(),
      rating: ratingNum,
    };

    if (req.file) {
      testimonialData.profile_image = `/uploads/${req.file.filename}`;
    }

    const testimonial = await Testimonial.create(testimonialData);

    res.status(201).json({
      success: true,
      message: 'Your testimonial has been submitted and is pending approval. Thank you!',
      data: {
        id: testimonial._id,
        customer_name: testimonial.customer_name,
        rating: testimonial.rating,
        status: testimonial.status,
      },
    });
  } catch (error) {
    if (req.file) {
      try { fs.unlinkSync(req.file.path); } catch (e) { /* ignore */ }
    }

    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      return res.status(400).json({ success: false, message: messages.join('. ') });
    }

    console.error('Error submitting testimonial:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/testimonials/admin
// @desc    Get all testimonials for admin
// @access  Public (add auth in production)
router.get('/admin', async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const query = {};
    if (status && ['Pending', 'Approved', 'Rejected'].includes(status)) {
      query.status = status;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const testimonials = await Testimonial.find(query)
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Testimonial.countDocuments(query);

    res.json({
      success: true,
      count: testimonials.length,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit)),
      data: testimonials,
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PATCH /api/testimonials/:id/status
// @desc    Update testimonial status (Approve/Reject/Toggle Featured)
// @access  Public (add auth in production)
router.patch('/:id/status', async (req, res) => {
  try {
    const { status, featured } = req.body;
    const updateData = {};

    if (status && ['Pending', 'Approved', 'Rejected'].includes(status)) {
      updateData.status = status;
    }
    if (featured !== undefined) {
      updateData.featured = Boolean(featured);
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields to update' });
    }

    const testimonial = await Testimonial.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!testimonial) {
      return res.status(404).json({ success: false, message: 'Testimonial not found' });
    }

    res.json({ success: true, data: testimonial });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   DELETE /api/testimonials/:id
// @desc    Delete a testimonial
// @access  Public (add auth in production)
router.delete('/:id', async (req, res) => {
  try {
    const testimonial = await Testimonial.findById(req.params.id);
    if (!testimonial) {
      return res.status(404).json({ success: false, message: 'Testimonial not found' });
    }

    if (testimonial.profile_image) {
      const imagePath = path.join(__dirname, '..', testimonial.profile_image);
      try { if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath); } catch (e) {}
    }

    await Testimonial.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Testimonial deleted successfully' });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/testimonials/featured
// @desc    Get featured testimonials
// @access  Public
router.get('/featured', async (req, res) => {
  try {
    const testimonials = await Testimonial.find({ status: 'Approved', featured: true })
      .select('-email -__v')
      .sort({ created_at: -1 })
      .limit(10);

    res.json({ success: true, count: testimonials.length, data: testimonials });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/testimonials/seed
// @desc    Seed sample testimonials
// @access  Public
router.post('/seed', async (req, res) => {
  try {
    const count = await Testimonial.countDocuments();
    if (count > 0) {
      return res.json({ success: true, message: `Already have ${count} testimonials. Delete them first to re-seed.` });
    }

    const samples = [
      { customer_name: 'Sarah Johnson', customer_role: 'CEO, TechStart', review_text: 'Absolutely incredible service! The team went above and beyond to deliver exactly what we needed. Highly recommend to anyone looking for quality work.', rating: 5, status: 'Approved', featured: true },
      { customer_name: 'Michael Chen', customer_role: 'Product Manager', review_text: 'Very professional and timely delivery. The attention to detail was impressive and the results exceeded our expectations.', rating: 5, status: 'Approved', featured: true },
      { customer_name: 'Emily Rodriguez', customer_role: 'Freelance Designer', review_text: 'Great experience working with this team. Communication was clear and the final product was exactly what I envisioned.', rating: 4, status: 'Approved', featured: true },
      { customer_name: 'James Wilson', customer_role: 'Startup Founder', review_text: 'Good service overall. There were some minor delays, but the quality of work made up for it. Would work with them again.', rating: 4, status: 'Approved', featured: false },
      { customer_name: 'Priya Patel', customer_role: 'Marketing Director', review_text: 'Outstanding results! Our conversion rates improved significantly after implementing their recommendations. Truly world-class service.', rating: 5, status: 'Approved', featured: true },
      { customer_name: 'David Kim', customer_role: 'Software Engineer', review_text: 'Solid work. The team was knowledgeable and responsive. I appreciated their willingness to iterate on feedback.', rating: 4, status: 'Approved', featured: false },
      { customer_name: 'Lisa Thompson', customer_role: 'Small Business Owner', review_text: 'They transformed our online presence completely. The design is beautiful and user-friendly. So happy with the results!', rating: 5, status: 'Approved', featured: true },
      { customer_name: 'Ahmed Hassan', customer_role: 'E-commerce Manager', review_text: 'Professional, efficient, and creative. The project was delivered on time and within budget. A great partner for any business.', rating: 5, status: 'Approved', featured: false },
      { customer_name: 'Olivia Martinez', customer_role: 'Content Creator', review_text: 'Very happy with the experience. The team understood my vision and brought it to life perfectly. Will definitely return for future projects.', rating: 4, status: 'Approved', featured: false },
      { customer_name: 'Robert Taylor', customer_role: 'CTO, CloudScale', review_text: 'Exceptional technical expertise. They solved complex problems with elegant solutions. A true pleasure to work with.', rating: 5, status: 'Approved', featured: true },
      { customer_name: 'Jessica Brown', customer_role: 'UX Designer', review_text: 'Amazing attention to user experience. Our customers love the new design and we have seen a 40% increase in engagement.', rating: 5, status: 'Pending', featured: false },
      { customer_name: 'Thomas Anderson', customer_role: 'DevOps Engineer', review_text: 'The deployment pipeline they set up saved us countless hours. Very efficient and reliable team to work with.', rating: 4, status: 'Pending', featured: false },
    ];

    await Testimonial.insertMany(samples);
    res.json({ success: true, message: `Seeded ${samples.length} sample testimonials` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @route   DELETE /api/testimonials/seed
// @desc    Delete all seeded testimonials
// @access  Public
router.delete('/seed', async (req, res) => {
  try {
    await Testimonial.deleteMany({});
    res.json({ success: true, message: 'All testimonials deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;