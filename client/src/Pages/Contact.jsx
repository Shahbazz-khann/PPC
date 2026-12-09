import React, { useState } from 'react';
import { Send, Loader2, AlertCircle, CheckCircle2, Mail, Phone, Globe, MessageCircle } from 'lucide-react';
import Navbar from '../Components/Navbar';
import Footer from '../Components/Footer';
import HeroBg from '../assets/newlilla.webp';
import api from '../Services/Api';

/* ─── Component ───────────────────────────────────────────────── */
const Contact = () => {
  const [form, setForm] = useState({
    firstName: '',
    email: '',
    country: '',
    phone: '',
    message: '',
  });
  const [status, setStatus] = useState('idle'); // idle | sending | success | error
  const [errorMessage, setErrorMessage] = useState('');
  const [touched, setTouched] = useState({});

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleBlur = (e) => {
    setTouched((prev) => ({ ...prev, [e.target.name]: true }));
  };

  const errors = {
    firstName: !form.firstName.trim() ? 'Full name is required.' : '',
    email: !form.email.trim()
      ? 'Email is required.'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
      ? 'Please enter a valid email.'
      : '',
    country: !form.country.trim() ? 'Country is required.' : '',
    phone: !form.phone.trim() ? 'WhatsApp number is required.' : '',
    message: !form.message.trim() ? 'Message cannot be empty.' : '',
  };

  const isValid = !errors.firstName && !errors.email && !errors.country && !errors.phone && !errors.message;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ firstName: true, email: true, country: true, phone: true, message: true });
    if (!isValid) return;

    setStatus('sending');
    setErrorMessage('');

    try {
      const res = await api.post('/public/contact', {
        name: form.firstName,
        firstName: form.firstName,
        email: form.email,
        country: form.country,
        phone: form.phone,
        message: form.message,
      });

      if (res && res.success) {
        setStatus('success');
        setForm({ firstName: '', email: '', country: '', phone: '', message: '' });
        setTouched({});
      } else {
        setStatus('error');
        setErrorMessage(res?.message || 'Failed to send message. Please try again.');
      }
    } catch (err) {
      console.error('Contact form submission error:', err);
      setStatus('error');
      setErrorMessage(err?.message || 'Failed to send message. Please try again.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-sans">

      {/* ── Hero Section — Full Viewport with Mosque BG + Floating Navbar ── */}
      <section className="relative min-h-screen flex flex-col">

        {/* Background Image */}
        <img
          src={HeroBg}
          alt="Contact Us Background"
          className="absolute inset-0 w-full h-full object-cover object-left z-0"
        />

        {/* ── Floating Navbar — sits on top of image ── */}
        <div className="relative z-20">
          <Navbar />
        </div>

        {/* ── Content Grid ──────────────────────────────────────── */}
        <div className="relative z-10 flex-1 w-full px-4 sm:px-8 md:pr-12 lg:pr-16 xl:pr-24 py-12 md:py-16 flex items-center justify-end">
          <div className="w-full max-w-md bg-white/25 backdrop-blur-md border border-white/40 rounded-3xl shadow-2xl p-7 md:p-9">

              {/* Form Header */}
              <div className="mb-7">
                <h2 className="text-2xl font-extrabold text-[#063B29] drop-shadow-sm">Send us a Message</h2>
                <p className="text-gray-700 text-sm mt-1.5 font-medium">
                  Fill out the form below and we'll get back to you as soon as possible.
                </p>
              </div>

              {/* Success Banner */}
              {status === 'success' && (
                <div className="mb-5 p-4 bg-emerald-50/90 backdrop-blur-sm border border-emerald-200 rounded-xl flex items-center gap-3 text-emerald-800 text-sm font-semibold">
                  <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
                  Thank you! Your message has been sent successfully. We will get back to you shortly.
                </div>
              )}

              {/* Error Banner */}
              {status === 'error' && (
                <div className="mb-5 p-4 bg-red-50/90 backdrop-blur-sm border border-red-200 rounded-xl flex items-center gap-3 text-red-800 text-sm font-semibold">
                  <AlertCircle size={18} className="shrink-0 text-red-600" />
                  {errorMessage || 'Failed to send your message. Please try again.'}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">

                {/* Row 1 — Full Name & Country (Parallel) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Full Name */}
                  <div className="min-w-0">
                    <div className={`flex items-center gap-2.5 border rounded-xl px-4 py-3 overflow-hidden transition-all bg-white/40 backdrop-blur-sm ${
                      touched.firstName && errors.firstName
                        ? 'border-red-400 bg-red-50/70 focus-within:ring-2 focus-within:ring-red-200'
                        : 'border-white/60 focus-within:border-[#063B29] focus-within:bg-white/60 focus-within:ring-2 focus-within:ring-[#063B29]/15'
                    }`}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-600 shrink-0"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
                      <input
                        name="firstName"
                        type="text"
                        value={form.firstName}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        placeholder="Full Name *"
                        className="flex-1 min-w-0 w-full text-sm font-medium text-gray-900 bg-transparent outline-none placeholder-gray-600"
                      />
                    </div>
                    {touched.firstName && errors.firstName && (
                      <p className="mt-1 text-xs text-red-600 font-medium flex items-center gap-1">
                        <AlertCircle size={11} /> {errors.firstName}
                      </p>
                    )}
                  </div>

                  {/* Country */}
                  <div className="min-w-0">
                    <div className={`flex items-center gap-2.5 border rounded-xl px-4 py-3 overflow-hidden transition-all bg-white/40 backdrop-blur-sm ${
                      touched.country && errors.country
                        ? 'border-red-400 bg-red-50/70 focus-within:ring-2 focus-within:ring-red-200'
                        : 'border-white/60 focus-within:border-[#063B29] focus-within:bg-white/60 focus-within:ring-2 focus-within:ring-[#063B29]/15'
                    }`}>
                      <Globe size={15} className="text-gray-600 shrink-0" />
                      <input
                        name="country"
                        type="text"
                        value={form.country}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        placeholder="Country *"
                        className="flex-1 min-w-0 w-full text-sm font-medium text-gray-900 bg-transparent outline-none placeholder-gray-600"
                      />
                    </div>
                    {touched.country && errors.country && (
                      <p className="mt-1 text-xs text-red-600 font-medium flex items-center gap-1">
                        <AlertCircle size={11} /> {errors.country}
                      </p>
                    )}
                  </div>
                </div>

                {/* Row 2 — Email Address (Stacked under Full Name & Country) */}
                <div>
                  <div className={`flex items-center gap-2.5 border rounded-xl px-4 py-3 overflow-hidden transition-all bg-white/40 backdrop-blur-sm ${
                    touched.email && errors.email
                      ? 'border-red-400 bg-red-50/70 focus-within:ring-2 focus-within:ring-red-200'
                      : 'border-white/60 focus-within:border-[#063B29] focus-within:bg-white/60 focus-within:ring-2 focus-within:ring-[#063B29]/15'
                  }`}>
                    <Mail size={15} className="text-gray-600 shrink-0" />
                    <input
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      placeholder="Email Address *"
                      className="flex-1 min-w-0 w-full text-sm font-medium text-gray-900 bg-transparent outline-none placeholder-gray-600"
                    />
                  </div>
                  {touched.email && errors.email && (
                    <p className="mt-1 text-xs text-red-600 font-medium flex items-center gap-1">
                      <AlertCircle size={11} /> {errors.email}
                    </p>
                  )}
                </div>

                {/* Row 3 — WhatsApp Number */}
                <div>
                  <div className={`flex items-center gap-2.5 border rounded-xl px-4 py-3 overflow-hidden transition-all bg-white/40 backdrop-blur-sm ${
                    touched.phone && errors.phone
                      ? 'border-red-400 bg-red-50/70 focus-within:ring-2 focus-within:ring-red-200'
                      : 'border-white/60 focus-within:border-[#063B29] focus-within:bg-white/60 focus-within:ring-2 focus-within:ring-[#063B29]/15'
                  }`}>
                    <MessageCircle size={15} className="text-gray-600 shrink-0" />
                    <input
                      name="phone"
                      type="tel"
                      value={form.phone}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      placeholder="WhatsApp Number *"
                      className="flex-1 min-w-0 w-full text-sm font-medium text-gray-900 bg-transparent outline-none placeholder-gray-600"
                    />
                  </div>
                  {touched.phone && errors.phone && (
                    <p className="mt-1 text-xs text-red-600 font-medium flex items-center gap-1">
                      <AlertCircle size={11} /> {errors.phone}
                    </p>
                  )}
                </div>

                {/* Row 4 — Message */}
                <div>
                  <div className={`flex gap-2.5 border rounded-xl px-4 py-2.5 overflow-hidden transition-all bg-white/40 backdrop-blur-sm ${
                    touched.message && errors.message
                      ? 'border-red-400 bg-red-50/70 focus-within:ring-2 focus-within:ring-red-200'
                      : 'border-white/60 focus-within:border-[#063B29] focus-within:bg-white/60 focus-within:ring-2 focus-within:ring-[#063B29]/15'
                  }`}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-600 shrink-0 mt-0.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    <textarea
                      name="message"
                      rows={3}
                      value={form.message}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      placeholder="Your Message *"
                      className="flex-1 min-w-0 w-full text-sm font-medium text-gray-900 bg-transparent outline-none placeholder-gray-600 resize-none"
                    />
                  </div>
                  {touched.message && errors.message && (
                    <p className="mt-1 text-xs text-red-600 font-medium flex items-center gap-1">
                      <AlertCircle size={11} /> {errors.message}
                    </p>
                  )}
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={status === 'sending'}
                  className="w-full flex items-center justify-center gap-2.5 bg-[#063B29] hover:bg-[#0a5a3d] disabled:opacity-60 text-white font-bold text-sm tracking-wide py-4 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl cursor-pointer"
                >
                  {status === 'sending' ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Sending Message…
                    </>
                  ) : (
                    <>
                      <Send size={16} />
                      Send Message
                    </>
                  )}
                </button>

              </form>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────── */}
      <Footer />
    </div>
  );
};

export default Contact;
