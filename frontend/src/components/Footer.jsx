import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, Mail, Phone, MapPin, Send, Briefcase, Globe, Heart } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function Footer() {
  const { user } = useAuth();
  
  if (!user) return null; // Only show footer for authenticated users inside dashboard layout

  return (
    <footer className="footer-container">
      <div className="footer-content">
        {/* Brand Column */}
        <div className="footer-col brand-col">
          <div className="footer-logo">
            <div className="footer-logo-icon">
              <Eye size={20} color="white" />
            </div>
            <span className="footer-logo-text">RetinAI</span>
          </div>
          <p className="footer-tagline">
            Empowering ophthalmologists and patients with advanced deep learning OCT diagnostics for early retinal disease detection.
          </p>
          <div className="social-links">
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="social-icon" aria-label="Twitter">
              <Send size={16} />
            </a>
            <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="social-icon" aria-label="LinkedIn">
              <Briefcase size={16} />
            </a>
            <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="social-icon" aria-label="GitHub">
              <Globe size={16} />
            </a>
          </div>
        </div>

        {/* Quick Links Column */}
        <div className="footer-col">
          <h3 className="footer-title">Navigation</h3>
          <ul className="footer-links">
            {user?.role === 'ADMIN' ? (
              <>
                <li><Link to="/admin/dashboard">Admin Dashboard</Link></li>
                <li><Link to="/admin/users">User Management</Link></li>
                <li><Link to="/admin/scans">Scan Logs</Link></li>
              </>
            ) : (
              <>
                <li><Link to="/dashboard">Dashboard</Link></li>
                <li><Link to="/predict">New Scan</Link></li>
                <li><Link to="/history">My History</Link></li>
                <li><Link to="/reports">Reports</Link></li>
                <li><Link to="/profile">Profile</Link></li>
              </>
            )}
          </ul>
        </div>

        {/* Medical Resources Column */}
        <div className="footer-col">
          <h3 className="footer-title">Medical Resources</h3>
          <ul className="footer-links">
            <li>
              <a href="https://www.aao.org/eye-health/diseases/what-is-choroidal-neovascularization" target="_blank" rel="noopener noreferrer">
                About CNV Disease
              </a>
            </li>
            <li>
              <a href="https://www.aao.org/eye-health/diseases/what-is-diabetic-macular-edema" target="_blank" rel="noopener noreferrer">
                About DME Disease
              </a>
            </li>
            <li>
              <a href="https://www.aao.org/eye-health/diseases/what-are-drusen" target="_blank" rel="noopener noreferrer">
                Understanding Drusen
              </a>
            </li>
            <li>
              <a href="https://www.aao.org/eye-health/tips-prevention-list" target="_blank" rel="noopener noreferrer">
                General Eye Care Tips
              </a>
            </li>
          </ul>
        </div>

        {/* Contact Us Column */}
        <div className="footer-col">
          <h3 className="footer-title">Contact & Support</h3>
          <ul className="footer-contact-info">
            <li>
              <MapPin size={14} className="contact-icon" />
              <span>Belgaum, Karnataka, India</span>
            </li>
            <li>
              <Phone size={14} className="contact-icon" />
              <a href="tel:+918431192061" style={{ color: 'inherit', textDecoration: 'none' }}>+91 84311 92061</a>
            </li>
            <li>
              <Mail size={14} className="contact-icon" />
              <a href="mailto:vaibhavpatil1267@gmail.com" style={{ color: 'inherit', textDecoration: 'none' }}>vaibhavpatil1267@gmail.com</a>
            </li>
          </ul>
        </div>
      </div>

      {/* Footer Bottom Bar */}
      <div className="footer-bottom">
        <p className="footer-copyright">
          &copy; {new Date().getFullYear()} RetinAI. All rights reserved.
        </p>
        <div className="footer-bottom-links">
          <a href="#privacy">Privacy Policy</a>
          <span className="divider">·</span>
          <a href="#terms">Terms of Service</a>
          <span className="divider">·</span>
          <span className="crafted-by">
            Made with <Heart size={10} className="heart-icon" /> for eye health
          </span>
        </div>
      </div>
    </footer>
  );
}
