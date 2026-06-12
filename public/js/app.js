/* ===== CONFIGURATION ===== */
const API_BASE = 'http://localhost:5000/api/testimonials';
let testimonials = [];
let currentIndex = 0;
let autoSlideInterval = null;
let isTransitioning = false;
let currentView = 'carousel';
let submittedReviews = JSON.parse(localStorage.getItem('submittedReviews') || '[]');

/* ===== DOM REFERENCES ===== */
const carouselTrack = document.getElementById('carouselTrack');
const paginationDots = document.getElementById('paginationDots');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const testimonialsGrid = document.getElementById('testimonialsGrid');
const openFormBtn = document.getElementById('openFormBtn');
const heroFormBtn = document.getElementById('heroFormBtn');
const ctaBtn = document.getElementById('ctaBtn');
const emptyReviewBtn = document.getElementById('emptyReviewBtn');
const closeFormBtn = document.getElementById('closeFormBtn');
const formOverlay = document.getElementById('formOverlay');
const reviewForm = document.getElementById('reviewForm');
const submitBtn = document.getElementById('submitBtn');
const submitBtnText = document.getElementById('submitBtnText');
const submitSpinner = document.getElementById('submitSpinner');
const formSuccess = document.getElementById('formSuccess');
const charCount = document.getElementById('charCount');
const reviewText = document.getElementById('review_text');
const fileUploadText = document.getElementById('fileUploadText');
const profileImage = document.getElementById('profile_image');
const menuBtn = document.getElementById('menuBtn');
const headerNav = document.getElementById('headerNav');

// Stats
const totalReviewsStat = document.getElementById('totalReviewsStat');
const avgRatingStat = document.getElementById('avgRatingStat');
const fiveStarStat = document.getElementById('fiveStarStat');
const featuredStat = document.getElementById('featuredStat');

// Your Reviews
const yourReviewsList = document.getElementById('yourReviewsList');
const yourReviewsEmpty = document.getElementById('yourReviewsEmpty');
const pendingNotification = document.getElementById('pendingNotification');
const dismissPending = document.getElementById('dismissPending');

// Recent
const recentGrid = document.getElementById('recentGrid');
const recentSort = document.getElementById('recentSort');
const recentSearch = document.getElementById('recentSearch');
const recentLoading = document.getElementById('recentLoading');

// Detail modal
const detailOverlay = document.getElementById('detailModalOverlay');
const detailBody = document.getElementById('detailModalBody');
const detailClose = document.getElementById('detailModalClose');

// View toggle
const carouselViewBtn = document.getElementById('carouselViewBtn');
const gridViewBtn = document.getElementById('gridViewBtn');
const carouselWrapper = document.getElementById('carouselWrapper');

/* ===== MOBILE MENU ===== */
if (menuBtn) {
  menuBtn.addEventListener('click', () => {
    headerNav.classList.toggle('open');
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.header__inner')) headerNav.classList.remove('open');
  });
}

/* ===== STAR RATING INPUT ===== */
const starInputContainer = document.getElementById('starRatingInput');
const ratingHidden = document.getElementById('rating');
const ratingError = document.getElementById('ratingError');
let selectedRating = 0;

if (starInputContainer) {
  starInputContainer.addEventListener('click', (e) => {
    const star = e.target.closest('.star');
    if (!star) return;
    selectedRating = parseInt(star.dataset.value);
    ratingHidden.value = selectedRating;
    ratingError.textContent = '';
    updateStarDisplay();
  });

  starInputContainer.addEventListener('mouseover', (e) => {
    const star = e.target.closest('.star');
    if (!star) return;
    const value = parseInt(star.dataset.value);
    starInputContainer.querySelectorAll('.star').forEach((s, i) => {
      s.classList.toggle('hovered', i < value);
    });
  });

  starInputContainer.addEventListener('mouseout', () => {
    starInputContainer.querySelectorAll('.star').forEach(s => s.classList.remove('hovered'));
  });
}

function updateStarDisplay() {
  if (!starInputContainer) return;
  starInputContainer.querySelectorAll('.star').forEach((s, i) => {
    if (i < selectedRating) {
      s.classList.add('selected');
      s.innerHTML = '&#9733;';
    } else {
      s.classList.remove('selected');
      s.innerHTML = '&#9734;';
    }
  });
}

/* ===== FILE UPLOAD ===== */
if (profileImage) {
  profileImage.addEventListener('change', (e) => {
    fileUploadText.textContent = e.target.files[0] ? e.target.files[0].name : 'Choose an image or drag here';
  });
}

/* ===== CHAR COUNTER ===== */
if (reviewText) {
  reviewText.addEventListener('input', () => {
    const len = reviewText.value.length;
    charCount.textContent = `${len} / 2000`;
    charCount.style.color = len > 1900 ? '#ef4444' : '#64748b';
  });
}

/* ===== FORM OPEN/CLOSE ===== */
function openForm() {
  formOverlay.classList.add('modal-overlay--open');
  document.body.style.overflow = 'hidden';
  stopAutoSlide();
}

function closeForm() {
  formOverlay.classList.remove('modal-overlay--open');
  document.body.style.overflow = '';
  if (testimonials.length > 0) startAutoSlide();
}

[openFormBtn, heroFormBtn, ctaBtn, emptyReviewBtn].forEach(btn => {
  if (btn) btn.addEventListener('click', openForm);
});
if (closeFormBtn) closeFormBtn.addEventListener('click', closeForm);
if (formOverlay) {
  formOverlay.addEventListener('click', (e) => {
    if (e.target === formOverlay) closeForm();
  });
}

/* ===== FORM SUBMIT ===== */
if (reviewForm) {
  reviewForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    document.querySelectorAll('.form__error').forEach(el => el.textContent = '');
    document.querySelectorAll('.form__input').forEach(el => el.classList.remove('form__input--error'));
    if (formSuccess) formSuccess.classList.add('hidden');

    let isValid = true;
    const name = document.getElementById('customer_name').value.trim();
    const review = reviewText.value.trim();
    const rating = parseInt(ratingHidden.value);

    if (!name || name.length < 2) {
      showFormError('nameError', 'Name is required (min 2 characters)');
      document.getElementById('customer_name').classList.add('form__input--error');
      isValid = false;
    }
    if (!rating || rating < 1 || rating > 5) {
      ratingError.textContent = 'Please select a rating';
      isValid = false;
    }
    if (!review || review.length < 10) {
      showFormError('reviewError', 'Review must be at least 10 characters');
      document.getElementById('review_text').classList.add('form__input--error');
      isValid = false;
    }
    if (!isValid) return;

    const formData = new FormData();
    formData.append('customer_name', name);
    formData.append('review_text', review);
    formData.append('rating', rating);
    const email = document.getElementById('email').value.trim();
    if (email) formData.append('email', email);
    const role = document.getElementById('customer_role').value.trim();
    if (role) formData.append('customer_role', role);
    if (profileImage.files[0]) formData.append('profile_image', profileImage.files[0]);

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}`, { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Submission failed');

      // Track submission in localStorage
      const pendingReview = { name, review, rating, role, email, status: 'Pending', timestamp: Date.now() };
      submittedReviews.push(pendingReview);
      localStorage.setItem('submittedReviews', JSON.stringify(submittedReviews));

      if (formSuccess) {
        formSuccess.classList.remove('hidden');
        formSuccess.innerHTML = '<i class="fas fa-check-circle"></i> <span>Your review has been submitted and is pending approval. Thank you!</span>';
      }
      reviewForm.reset();
      selectedRating = 0;
      ratingHidden.value = 0;
      updateStarDisplay();
      fileUploadText.textContent = 'Choose an image or drag here';
      charCount.textContent = '0 / 2000';
      charCount.style.color = '#64748b';

      renderYourReviews();
      showPendingNotification();

      setTimeout(() => { closeForm(); if (formSuccess) formSuccess.classList.add('hidden'); }, 3000);
    } catch (error) {
      showFormError('reviewError', error.message);
      document.getElementById('review_text').classList.add('form__input--error');
    } finally {
      setSubmitting(false);
    }
  });
}

function showFormError(id, msg) {
  const el = document.getElementById(id);
  if (el) el.textContent = msg;
}

function setSubmitting(submitting) {
  if (!submitBtn) return;
  submitBtn.disabled = submitting;
  submitBtnText.classList.toggle('hidden', submitting);
  submitSpinner.classList.toggle('hidden', !submitting);
}

/* ===== YOUR REVIEWS ===== */
function renderYourReviews() {
  if (!yourReviewsList || !yourReviewsEmpty) return;
  const reviews = JSON.parse(localStorage.getItem('submittedReviews') || '[]');

  if (reviews.length === 0) {
    yourReviewsEmpty.classList.remove('hidden');
    yourReviewsList.classList.add('hidden');
    return;
  }

  yourReviewsEmpty.classList.add('hidden');
  yourReviewsList.classList.remove('hidden');
  yourReviewsList.innerHTML = reviews.slice().reverse().map((r, i) => {
    const initials = r.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2);
    const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);
    return `
      <div class="your-review-card">
        <div class="your-review-card__avatar">${initials}</div>
        <div class="your-review-card__info">
          <div class="your-review-card__header">
            <span class="your-review-card__name">${escapeHtml(r.name)}</span>
            <span class="your-review-card__status ${r.status}">${r.status}</span>
          </div>
          <div class="your-review-card__stars">${stars}</div>
          <div class="your-review-card__text">
            <span class="truncated">${escapeHtml(r.review)}</span>
          </div>
          ${r.role ? `<div style="font-size:0.8rem;color:var(--color-text-muted);margin-top:4px;">${escapeHtml(r.role)}</div>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function showPendingNotification() {
  if (pendingNotification) {
    pendingNotification.classList.remove('hidden');
    setTimeout(() => pendingNotification.classList.add('hidden'), 6000);
  }
}

if (dismissPending) {
  dismissPending.addEventListener('click', () => pendingNotification.classList.add('hidden'));
}

/* ===== RENDER STARS ===== */
function renderStars(rating) {
  return Array(5).fill('').map((_, i) =>
    i < rating ? '<span class="star-filled">&#9733;</span>' : '<span class="star-empty">&#9734;</span>'
  ).join('');
}

function renderStarsSimple(rating) {
  return '★'.repeat(rating) + '☆'.repeat(5 - rating);
}

function escapeHtml(text) {
  if (!text) return '';
  const d = document.createElement('div');
  d.textContent = text;
  return d.innerHTML;
}

function getInitials(name) {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2);
}

/* ===== FETCH TESTIMONIALS ===== */
async function fetchTestimonials() {
  try {
    const res = await fetch(`${API_BASE}?sort=newest&limit=50`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to fetch');
    testimonials = data.data || [];
    renderCarousel();
    updatePagination();
    renderGrid();
    renderRecentReviews();
    renderStats();
    if (testimonials.length > 0) startAutoSlide();
  } catch (error) {
    console.error('Error:', error);
    carouselTrack.innerHTML = `<div class="empty-state"><span class="empty-state__icon">💬</span><p class="empty-state__text">Unable to load testimonials.</p></div>`;
  }
}

/* ===== RENDER STATS ===== */
function renderStats() {
  const total = testimonials.length;
  if (totalReviewsStat) totalReviewsStat.textContent = total;

  if (total === 0) {
    if (avgRatingStat) avgRatingStat.textContent = '0.0';
    if (fiveStarStat) fiveStarStat.textContent = '0';
    if (featuredStat) featuredStat.textContent = '0';
    return;
  }

  const sum = testimonials.reduce((a, t) => a + t.rating, 0);
  if (avgRatingStat) avgRatingStat.textContent = (sum / total).toFixed(1);
  if (fiveStarStat) fiveStarStat.textContent = testimonials.filter(t => t.rating === 5).length;
  if (featuredStat) featuredStat.textContent = testimonials.filter(t => t.featured).length;
}

/* ===== RENDER CAROUSEL ===== */
function renderCarousel() {
  carouselTrack.innerHTML = '';
  if (testimonials.length === 0) {
    carouselTrack.innerHTML = `<div class="empty-state"><span class="empty-state__icon">⭐</span><p class="empty-state__text">No testimonials yet. Be the first to leave a review!</p></div>`;
    return;
  }
  testimonials.forEach((t, i) => {
    const card = createTestimonialCard(t, i);
    carouselTrack.appendChild(card);
  });
  goToSlide(0, false);
}

function createTestimonialCard(t, i) {
  const card = document.createElement('div');
  card.className = 'testimonial-card';
  card.setAttribute('aria-label', `Testimonial ${i + 1} by ${t.customer_name}`);
  const initials = getInitials(t.customer_name);
  const avatarHtml = t.profile_image
    ? `<img src="http://localhost:5000${t.profile_image}" alt="${escapeHtml(t.customer_name)}" class="testimonial-card__avatar" loading="lazy" />`
    : `<div class="testimonial-card__avatar--placeholder">${initials}</div>`;
  card.innerHTML = `
    <div class="testimonial-card__stars">${renderStars(t.rating)}</div>
    <p class="testimonial-card__text">${escapeHtml(t.review_text)}</p>
    <div class="testimonial-card__author">
      ${avatarHtml}
      <div class="testimonial-card__info">
        <div class="testimonial-card__name">${escapeHtml(t.customer_name)}</div>
        ${t.customer_role ? `<div class="testimonial-card__role">${escapeHtml(t.customer_role)}</div>` : ''}
      </div>
    </div>
  `;
  card.addEventListener('click', () => openDetailModal(t));
  card.style.cursor = 'pointer';
  return card;
}

/* ===== CAROUSEL NAV ===== */
function goToSlide(index, animate = true) {
  if (testimonials.length === 0) return;
  if (isTransitioning && animate) return;
  if (index >= testimonials.length) index = 0;
  if (index < 0) index = testimonials.length - 1;
  currentIndex = index;
  carouselTrack.style.transition = animate ? 'transform 0.5s cubic-bezier(0.25,0.46,0.45,0.94)' : 'none';
  if (animate) { isTransitioning = true; setTimeout(() => { isTransitioning = false; }, 500); }
  carouselTrack.style.transform = `translateX(${-currentIndex * 100}%)`;
  updatePagination();
  updateAriaHidden();
}

function updateAriaHidden() {
  carouselTrack.querySelectorAll('.testimonial-card').forEach((c, i) => {
    c.setAttribute('aria-hidden', i !== currentIndex);
  });
}

if (prevBtn) prevBtn.addEventListener('click', () => { stopAutoSlide(); goToSlide(currentIndex - 1); startAutoSlide(); });
if (nextBtn) nextBtn.addEventListener('click', () => { stopAutoSlide(); goToSlide(currentIndex + 1); startAutoSlide(); });

function updatePagination() {
  paginationDots.innerHTML = '';
  if (testimonials.length <= 1) return;
  testimonials.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'carousel__dot' + (i === currentIndex ? ' carousel__dot--active' : '');
    dot.setAttribute('aria-label', `Go to testimonial ${i + 1}`);
    dot.addEventListener('click', () => { stopAutoSlide(); goToSlide(i); startAutoSlide(); });
    paginationDots.appendChild(dot);
  });
}

/* ===== AUTO SLIDE ===== */
function startAutoSlide() {
  stopAutoSlide();
  if (testimonials.length <= 1) return;
  autoSlideInterval = setInterval(() => goToSlide(currentIndex + 1), 5000);
}

function stopAutoSlide() {
  if (autoSlideInterval) { clearInterval(autoSlideInterval); autoSlideInterval = null; }
}

if (carouselWrapper) {
  carouselWrapper.addEventListener('mouseenter', stopAutoSlide);
  carouselWrapper.addEventListener('mouseleave', () => { if (testimonials.length > 0) startAutoSlide(); });
}

/* ===== TOUCH SWIPE ===== */
if (carouselWrapper) {
  let startX = 0, endX = 0, swiping = false;
  carouselWrapper.addEventListener('touchstart', (e) => { startX = e.changedTouches[0].screenX; swiping = true; stopAutoSlide(); }, { passive: true });
  carouselWrapper.addEventListener('touchmove', (e) => { if (swiping) endX = e.changedTouches[0].screenX; }, { passive: true });
  carouselWrapper.addEventListener('touchend', () => {
    if (!swiping) return;
    swiping = false;
    if (Math.abs(startX - endX) > 50) {
      goToSlide(startX - endX > 0 ? currentIndex + 1 : currentIndex - 1);
    }
    startAutoSlide();
  }, { passive: true });
}

/* ===== KEYBOARD ===== */
document.addEventListener('keydown', (e) => {
  if (formOverlay.classList.contains('modal-overlay--open')) {
    if (e.key === 'Escape') closeForm();
    return;
  }
  if (detailOverlay.classList.contains('open')) {
    if (e.key === 'Escape') closeDetailModal();
    return;
  }
  if (e.key === 'ArrowLeft') { stopAutoSlide(); goToSlide(currentIndex - 1); startAutoSlide(); }
  if (e.key === 'ArrowRight') { stopAutoSlide(); goToSlide(currentIndex + 1); startAutoSlide(); }
});

/* ===== VIEW TOGGLE ===== */
if (carouselViewBtn && gridViewBtn) {
  carouselViewBtn.addEventListener('click', () => {
    currentView = 'carousel';
    carouselViewBtn.classList.add('active');
    gridViewBtn.classList.remove('active');
    carouselWrapper.classList.remove('hidden');
    testimonialsGrid.classList.add('hidden');
    if (testimonials.length > 0) startAutoSlide();
  });
  gridViewBtn.addEventListener('click', () => {
    currentView = 'grid';
    gridViewBtn.classList.add('active');
    carouselViewBtn.classList.remove('active');
    carouselWrapper.classList.add('hidden');
    testimonialsGrid.classList.remove('hidden');
    stopAutoSlide();
  });
}

/* ===== GRID VIEW ===== */
function renderGrid() {
  testimonialsGrid.innerHTML = '';
  if (testimonials.length === 0) return;
  testimonials.forEach(t => {
    const card = createTestimonialCard(t, 0);
    card.style.flex = 'none';
    testimonialsGrid.appendChild(card);
  });
}

/* ===== RECENT REVIEWS ===== */
async function renderRecentReviews() {
  if (!recentGrid) return;
  try {
    const sort = recentSort ? recentSort.value : 'newest';
    const res = await fetch(`${API_BASE}?sort=${sort}&limit=50`);
    const data = await res.json();
    const items = data.data || [];

    recentGrid.innerHTML = '';
    items.forEach(t => {
      const card = document.createElement('div');
      card.className = 'recent-card';
      card.addEventListener('click', () => openDetailModal(t));
      const initials = getInitials(t.customer_name);
      const avatarHtml = t.profile_image
        ? `<img src="http://localhost:5000${t.profile_image}" class="recent-card__avatar" />`
        : `<div class="recent-card__avatar-placeholder">${initials}</div>`;
      const date = new Date(t.created_at).toLocaleDateString();
      card.innerHTML = `
        <div class="recent-card__header">
          <div class="recent-card__author">
            ${avatarHtml}
            <div>
              <div class="recent-card__name">${escapeHtml(t.customer_name)}</div>
              ${t.customer_role ? `<div class="recent-card__role">${escapeHtml(t.customer_role)}</div>` : ''}
            </div>
          </div>
          <div class="recent-card__stars">${renderStarsSimple(t.rating)}</div>
        </div>
        <div class="recent-card__text">${escapeHtml(t.review_text)}</div>
        <div class="recent-card__footer">
          <span class="recent-card__date">${date}</span>
          ${t.featured ? '<span class="recent-card__featured">⭐ Featured</span>' : ''}
        </div>
      `;
      recentGrid.appendChild(card);
    });

    if (items.length === 0) {
      recentGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--color-text-muted);">No reviews yet.</div>';
    }
  } catch (e) {
    console.error('Recent error:', e);
  }
}

if (recentSort) {
  recentSort.addEventListener('change', () => {
    recentGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;">Loading...</div>';
    renderRecentReviews();
  });
}

if (recentSearch) {
  recentSearch.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll('.recent-card').forEach(card => {
      card.style.display = card.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });
}

/* ===== DETAIL MODAL ===== */
function openDetailModal(t) {
  if (!detailOverlay || !detailBody) return;
  const initials = getInitials(t.customer_name);
  const avatarHtml = t.profile_image
    ? `<img src="http://localhost:5000${t.profile_image}" alt="${escapeHtml(t.customer_name)}" class="detail-avatar" />`
    : `<div class="detail-avatar-placeholder">${initials}</div>`;
  const date = new Date(t.created_at).toLocaleString();
  detailBody.innerHTML = `
    <div style="display:flex;align-items:center;gap:16px;margin-bottom:20px;">
      ${avatarHtml}
      <div>
        <div style="font-weight:600;font-size:1.1rem;">${escapeHtml(t.customer_name)}</div>
        ${t.customer_role ? `<div style="font-size:0.85rem;color:var(--color-text-muted);">${escapeHtml(t.customer_role)}</div>` : ''}
      </div>
    </div>
    <div style="margin-bottom:12px;">
      <span class="detail-stars">${renderStarsSimple(t.rating)}</span>
      ${t.featured ? ' <span style="margin-left:8px;">⭐ Featured</span>' : ''}
    </div>
    <div class="detail-review-box">${escapeHtml(t.review_text)}</div>
    <div style="margin-top:12px;font-size:0.8rem;color:var(--color-text-muted);">
      Submitted: ${date}
    </div>
  `;
  detailOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeDetailModal() {
  detailOverlay.classList.remove('open');
  document.body.style.overflow = '';
}

if (detailClose) detailClose.addEventListener('click', closeDetailModal);
if (detailOverlay) {
  detailOverlay.addEventListener('click', (e) => {
    if (e.target === detailOverlay) closeDetailModal();
  });
}

/* ===== INIT ===== */
document.addEventListener('DOMContentLoaded', () => {
  fetchTestimonials();
  renderYourReviews();
});