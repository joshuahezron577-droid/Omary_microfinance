'use client';

import { useState } from 'react';
import { FaWhatsapp } from 'react-icons/fa';
import { MapPin, Phone, Mail, Clock, CheckCircle2 } from 'lucide-react';

const WHATSAPP_NUMBER = '255773753292';
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

const contacts = [
  { icon: MapPin, label: 'Location', value: 'Makumbusho Bus Terminal, Dar es Salaam, Tanzania' },
  { icon: Phone,  label: 'Phone',    value: '+255 773 753 292' },
  { icon: Mail,   label: 'Email',    value: 'marwakishery99@gmail.com' },
  { icon: Clock,  label: 'Hours',    value: 'Open 24 hours, 7 days a week' },
];

export default function HelpPage() {
  const [form, setForm]       = useState({ name: '', email: '', message: '' });
  const [status, setStatus]   = useState('idle'); // idle | sending | sent

  const handleSubmit = (e) => {
    e.preventDefault();
    setStatus('sending');
    setTimeout(() => {
      setStatus('sent');
      setForm({ name: '', email: '', message: '' });
      setTimeout(() => setStatus('idle'), 4000);
    }, 2000);
  };
  return (
    <div className="space-y-8 max-w-5xl mx-auto">

      {/* Header */}
      <div className="text-center space-y-2 pt-4">
        <p className="text-xs uppercase tracking-[0.25em] text-amber-400 font-semibold">
          Contact Us
        </p>
        <h1 className="text-4xl font-extrabold text-white">Get in touch</h1>
        <p className="text-neutral-400 text-sm">
          Reach out for support, loan inquiries, or any office questions.
        </p>
      </div>

      {/* Main grid */}
      <div className="grid gap-8 lg:grid-cols-2">

        {/* LEFT — contacts + map */}
        <div className="space-y-6">

          {/* Contact cards */}
          <div className="space-y-3">
            {contacts.map(({ icon: Icon, label, value }) => (
              <div
                key={label}
                className="flex items-start gap-4 rounded-2xl border border-neutral-800 bg-[#121614] px-5 py-4"
              >
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-2.5 text-amber-400 shrink-0">
                  <Icon size={16} />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{label}</p>
                  <p className="mt-0.5 text-xs text-neutral-400">{value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* WhatsApp button — big blinking */}
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 w-full rounded-2xl bg-[#25D366] py-4 text-black font-bold text-base shadow-lg shadow-[#25D366]/20 hover:bg-[#20bd5a] transition-all"
          >
            <FaWhatsapp
              size={28}
              className="animate-pulse"
            />
            Chat on WhatsApp
          </a>

          {/* Map */}
          <div className="overflow-hidden rounded-2xl border border-neutral-800">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3961.9314886274237!2d39.24427517356315!3d-6.7781931662833035!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x185c4ddc42d5bdd1%3A0x66de0ffea4b54152!2sMakumbusho%20Bus%20terminal!5e0!3m2!1sen!2stz!4v1798614090632!5m2!1sen!2stz"
              width="100%"
              height="260"
              style={{ border: 0, display: 'block' }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </div>

        {/* RIGHT — message form */}
        <div className="rounded-2xl border border-neutral-800 bg-[#121614] p-6 space-y-5 h-fit">
          <div>
            <h2 className="font-bold text-white text-lg">Send a Message</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              We will get back to you as soon as possible.
            </p>
          </div>

          {status === 'sent' ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <CheckCircle2 size={40} className="text-emerald-400" />
              <p className="font-bold text-white text-lg">Message Sent!</p>
              <p className="text-xs text-neutral-500">
                Your message has been submitted successfully.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {[
                { key: 'name',  label: 'Name',  placeholder: 'Your name',  type: 'text'  },
                { key: 'email', label: 'Email', placeholder: 'Your email', type: 'email' },
              ].map(({ key, label, placeholder, type }) => (
                <div key={key}>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                    {label}
                  </label>
                  <input
                    type={type}
                    required
                    value={form[key]}
                    onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
                    placeholder={placeholder}
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm text-white placeholder-neutral-600 outline-none focus:border-amber-500 transition"
                  />
                </div>
              ))}

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                  Message
                </label>
                <textarea
                  rows={5}
                  required
                  value={form.message}
                  onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Your message..."
                  className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm text-white placeholder-neutral-600 outline-none focus:border-amber-500 transition resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={status === 'sending'}
                className="w-full rounded-xl bg-amber-500 py-3.5 text-sm font-bold text-black hover:bg-amber-400 transition uppercase tracking-widest disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {status === 'sending' ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-black/30 border-t-black animate-spin" />
                    Sending...
                  </>
                ) : (
                  'Send Message'
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
