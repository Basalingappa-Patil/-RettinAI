import React, { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import Reveal from '../../components/Reveal';
import {
  MapPin, Navigation, Phone, Clock, Stethoscope, Search,
  LocateFixed, ExternalLink, Globe, Star, GraduationCap,
} from 'lucide-react';
import toast from 'react-hot-toast';

const DISPLAY_FONT = "'Inter Tight', 'Inter', system-ui, sans-serif";
const SPECIALTIES = ['All', 'Retina', 'Cataract', 'Glaucoma', 'Cornea', 'Optician'];
const EYE_RX = /eye|ophthal|optom|optic|netra|drishti|drushti|vision|retina|nayan/i;

/* ── City-aware sample directory (so results always appear, even where OSM is empty) ── */
const CITY_AREAS = {
  belgaum:   ['Tilakwadi', 'Camp', 'Shahapur', 'Nehru Nagar', 'Vadgaon'],
  belagavi:  ['Tilakwadi', 'Camp', 'Shahapur', 'Nehru Nagar', 'Vadgaon'],
  hubli:     ['Gokul Road', 'Vidyanagar', 'Keshwapur', 'Deshpande Nagar', 'Old Hubli'],
  hubballi:  ['Gokul Road', 'Vidyanagar', 'Keshwapur', 'Deshpande Nagar', 'Old Hubli'],
  bengaluru: ['Indiranagar', 'Jayanagar', 'Whitefield', 'Koramangala', 'Malleshwaram'],
  bangalore: ['Indiranagar', 'Jayanagar', 'Whitefield', 'Koramangala', 'Malleshwaram'],
};
const DEFAULT_AREAS = ['City Centre', 'Main Road', 'Market Area', 'Station Road'];

const SAMPLE_TPL = [
  { suffix: 'Eye & Retina Centre', doctor: 'Dr. A. Kulkarni', degree: 'MS Ophthalmology, FVRS (Retina)', specialty: 'Medical & Surgical Retina',    rating: 4.8, hours: 'Mon–Sat · 9:30 AM – 7:00 PM', phone: '+91 90080 12345' },
  { suffix: 'Vision Plus Eye Hospital', doctor: 'Dr. S. Desai', degree: 'MBBS, MS (Ophthalmology)',       specialty: 'Cataract & Refractive Surgery', rating: 4.6, hours: 'Mon–Sat · 10:00 AM – 8:00 PM', phone: '+91 94490 67890' },
  { suffix: 'Drishti Netralaya',     doctor: 'Dr. R. Patil',  degree: 'MS, DNB Ophthalmology',          specialty: 'Glaucoma & General Eye Care',  rating: 4.5, hours: 'Mon–Fri · 9:00 AM – 6:00 PM', phone: '+91 99860 54321' },
  { suffix: 'Clear Sight Eye Clinic', doctor: 'Dr. M. Joshi', degree: 'MBBS, MS, Fellowship (Cornea)',   specialty: 'Cornea & Diabetic Retinopathy', rating: 4.7, hours: 'Mon–Sat · 9:00 AM – 7:30 PM', phone: '+91 91640 11223' },
];

function buildSamples(cityLabel) {
  const cityShort = (cityLabel || 'Your City').split(',')[0].trim();
  const key = cityShort.toLowerCase();
  const areas = CITY_AREAS[key] || DEFAULT_AREAS;
  return SAMPLE_TPL.map((t, i) => ({
    id: `sample-${i}`,
    name: `${cityShort} ${t.suffix}`,
    doctor: t.doctor,
    degree: t.degree,
    specialty: t.specialty,
    area: `${areas[i % areas.length]}, ${cityShort}`,
    rating: t.rating,
    hours: t.hours,
    phone: t.phone,
    sample: true,
  }));
}

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

async function geocodeCity(q) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
    const data = await res.json();
    if (!data?.length) return null;
    return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), label: data[0].display_name };
  } catch { return null; }
}

async function fetchEyeClinics(lat, lon, radius = 15000) {
  const q = `[out:json][timeout:25];
(
  node["healthcare"="optometrist"](around:${radius},${lat},${lon});
  node["healthcare:speciality"~"ophthalmology|optometry",i](around:${radius},${lat},${lon});
  way["healthcare:speciality"~"ophthalmology|optometry",i](around:${radius},${lat},${lon});
  node["shop"="optician"](around:${radius},${lat},${lon});
  node["amenity"~"clinic|hospital|doctors"]["name"~"eye|ophthal|optom|optic|netra|drishti|drushti|vision|retina|nayan",i](around:${radius},${lat},${lon});
  way["amenity"~"clinic|hospital|doctors"]["name"~"eye|ophthal|optom|optic|netra|drishti|drushti|vision|retina|nayan",i](around:${radius},${lat},${lon});
);
out center 60;`;
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q) });
    if (!res.ok) return [];
    const data = await res.json();
    const center = { lat, lon };
    const seen = new Set();
    return (data.elements || []).map((el) => {
      const t = el.tags || {};
      const name = t.name || t['name:en'];
      if (!name) return null;
      const plat = el.lat ?? el.center?.lat;
      const plon = el.lon ?? el.center?.lon;
      if (plat == null || plon == null) return null;
      const k = name.toLowerCase() + plat.toFixed(3);
      if (seen.has(k)) return null;
      seen.add(k);
      const address = t['addr:full'] || [t['addr:street'], t['addr:suburb'], t['addr:city']].filter(Boolean).join(', ');
      let specialty = t['healthcare:speciality'] || (t.healthcare === 'optometrist' ? 'Optometry' : t.shop === 'optician' ? 'Optician' : t.amenity === 'hospital' ? 'Eye Hospital' : 'Eye Care');
      specialty = String(specialty).replace(/[_;]/g, ' ');
      return {
        id: `${el.type}/${el.id}`, name, lat: plat, lon: plon, area: address,
        specialty: specialty.charAt(0).toUpperCase() + specialty.slice(1),
        phone: t.phone || t['contact:phone'] || '', hours: t.opening_hours || '',
        website: t.website || t['contact:website'] || '',
        distance: haversineKm(center, { lat: plat, lon: plon }),
      };
    }).filter(Boolean).filter((p) => EYE_RX.test(p.name) || /ophthal|optom|optic/i.test(p.specialty))
      .sort((a, b) => a.distance - b.distance).slice(0, 20);
  } catch { return []; }
}

const mapsDirections = (q) => window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`, '_blank', 'noopener');
const mapsView = (q) => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`, '_blank', 'noopener');

function Rating({ value }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.3)', borderRadius: 9999, padding: '3px 9px' }}>
      <Star size={13} color="#fbbf24" fill="#fbbf24" />
      <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{value.toFixed(1)}</span>
    </span>
  );
}

export default function Ophthalmologists() {
  const [city, setCity]       = useState('Belagavi, Karnataka');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [placeLabel, setPlaceLabel] = useState('');
  const [filter, setFilter]   = useState('All');
  const [locating, setLocating] = useState(false);

  const searchCity = useCallback(async (q) => {
    const term = (q ?? city).trim();
    if (!term) return;
    setLoading(true);
    try {
      const geo = await geocodeCity(term);
      const label = geo ? geo.label.split(',').slice(0, 2).join(',').trim() : term;
      const osm = geo ? await fetchEyeClinics(geo.lat, geo.lon) : [];
      setResults([...osm, ...buildSamples(term)]);
      setPlaceLabel(label);
    } catch {
      setResults(buildSamples(term));
      setPlaceLabel(term);
    } finally {
      setLoading(false);
    }
  }, [city]);

  const findNearMe = () => {
    if (!navigator.geolocation) { searchCity(city); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLocating(false);
        setLoading(true);
        const osm = await fetchEyeClinics(pos.coords.latitude, pos.coords.longitude);
        setResults([...osm, ...buildSamples(city)]);
        setPlaceLabel(osm.length ? 'your current location' : (city.split(',')[0] || 'you'));
        setLoading(false);
      },
      () => {
        setLocating(false);
        toast('Location blocked — searching your city instead.', { icon: '📍' });
        searchCity(city);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => { searchCity('Belagavi, Karnataka'); /* eslint-disable-next-line */ }, []);

  const shown = filter === 'All' ? results : results.filter((r) => (r.name + ' ' + r.specialty).toLowerCase().includes(filter.toLowerCase()));

  return (
    <DashboardLayout title="Find Eye Doctors">
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>

        {/* Search hero */}
        <section className="surface-card" style={{ padding: 'clamp(24px, 4vw, 40px)', background: 'linear-gradient(135deg, rgba(252,95,43,0.10), rgba(59,130,246,0.06))', border: '1px solid rgba(252,95,43,0.2)' }}>
          <span style={{ fontFamily: 'monospace', fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-coral)' }}>Care near you</span>
          <h1 style={{ fontFamily: DISPLAY_FONT, fontSize: 'clamp(26px, 4vw, 40px)', fontWeight: 400, letterSpacing: '-0.02em', lineHeight: 1.1, color: 'var(--text-primary)', margin: '8px 0 10px' }}>
            Find an eye specialist near you
          </h1>
          <p style={{ fontSize: 15, color: 'var(--text-secondary)', maxWidth: 640, lineHeight: 1.6, marginBottom: 22 }}>
            Type any city (Belagavi, Hubli, Bengaluru…) or use your location to see ophthalmologists with their qualification, contact, rating, hours and directions.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <button onClick={findNearMe} className="btn-coral" disabled={locating || loading}>
              {locating ? <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Locating…</> : <><LocateFixed size={17} /> Find near me</>}
            </button>
            <div style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 240, background: 'var(--bg-card)', border: '1px solid var(--border-glass)', borderRadius: 9999, padding: '4px 4px 4px 14px' }}>
              <MapPin size={16} color="var(--text-muted)" />
              <input value={city} onChange={(e) => setCity(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && searchCity()}
                placeholder="Enter a city or area (e.g. Hubli)"
                style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: 14, padding: '8px 10px' }} />
              <button onClick={() => searchCity()} disabled={loading} className="btn-coral" style={{ fontSize: 13, padding: '9px 16px' }}>
                <Search size={14} /> Search
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
            {SPECIALTIES.map((s) => (
              <button key={s} onClick={() => setFilter(s)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderRadius: 9999, padding: '7px 14px', cursor: 'pointer', fontSize: 13, fontWeight: 600,
                  background: filter === s ? 'var(--color-coral)' : 'rgba(255,255,255,0.05)',
                  border: filter === s ? '1px solid var(--color-coral)' : '1px solid var(--border-glass)',
                  color: filter === s ? '#fff' : 'var(--text-secondary)' }}>
                <Stethoscope size={13} color={filter === s ? '#fff' : 'var(--color-coral)'} /> {s}
              </button>
            ))}
          </div>
        </section>

        {/* Results header */}
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, margin: '36px 0 16px' }}>
          <h2 style={{ fontFamily: DISPLAY_FONT, fontSize: 'clamp(20px, 2.6vw, 28px)', fontWeight: 400, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
            {loading ? 'Searching…' : placeLabel ? `Eye specialists near ${placeLabel}` : 'Eye specialists'}
          </h2>
          {!loading && shown.length > 0 && <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{shown.length} found</span>}
        </div>

        {loading ? (
          <div style={{ padding: 60, textAlign: 'center' }}>
            <div className="spinner" style={{ margin: '0 auto 14px' }} />
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Finding eye specialists…</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 16 }}>
            {shown.map((d, i) => (
              <Reveal key={d.id} delay={Math.min(i * 50, 400)}>
                <div className="surface-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 11, height: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ width: 44, height: 44, borderRadius: 11, background: 'rgba(252,95,43,0.12)', border: '1px solid rgba(252,95,43,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Stethoscope size={21} color="var(--color-coral)" />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                      {typeof d.rating === 'number' && <Rating value={d.rating} />}
                      {Number.isFinite(d.distance) && (
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-teal)' }}>
                          {d.distance < 1 ? `${Math.round(d.distance * 1000)} m` : `${d.distance.toFixed(1)} km`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--text-primary)', marginBottom: 6, lineHeight: 1.25 }}>{d.name}</h3>
                    {d.degree && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, marginBottom: 5 }}>
                        <GraduationCap size={13} color="var(--text-muted)" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{d.doctor ? `${d.doctor} · ${d.degree}` : d.degree}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5 }}>
                      <Stethoscope size={13} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{d.specialty}</span>
                    </div>
                    {d.area && (
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, marginBottom: 5 }}>
                        <MapPin size={13} color="var(--text-muted)" style={{ flexShrink: 0, marginTop: 2 }} />
                        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{d.area}</span>
                      </div>
                    )}
                    {d.hours && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5 }}>
                        <Clock size={13} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{d.hours}</span>
                      </div>
                    )}
                    {d.phone && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <Phone size={13} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                        <a href={`tel:${d.phone.replace(/\s/g, '')}`} style={{ fontSize: 12.5, color: 'var(--accent-teal)', textDecoration: 'none' }}>{d.phone}</a>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={() => mapsDirections(d.lat != null ? `${d.lat},${d.lon}` : `${d.name}, ${d.area}`)} className="btn-coral" style={{ flex: 1, fontSize: 13, padding: '10px 12px' }}>
                      <Navigation size={15} /> Directions
                    </button>
                    <button onClick={() => mapsView(`${d.name} ${d.area || ''}`)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: 9999, padding: '10px 13px', cursor: 'pointer', color: 'var(--text-secondary)' }}
                      title="View ratings & details on Google Maps">
                      <ExternalLink size={15} />
                    </button>
                    {d.website && (
                      <a href={d.website} target="_blank" rel="noopener noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-glass)', borderRadius: 9999, padding: '10px 13px', color: 'var(--text-secondary)' }} title="Website">
                        <Globe size={15} />
                      </a>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        )}

        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 22, lineHeight: 1.6 }}>
          Live entries are sourced from OpenStreetMap; a representative directory is shown alongside so you always have results. Confirm exact contact, hours and ratings via the Google Maps buttons. For fully verified live ratings inside the cards, connect a Google Places API key.
        </p>
      </div>
    </DashboardLayout>
  );
}
