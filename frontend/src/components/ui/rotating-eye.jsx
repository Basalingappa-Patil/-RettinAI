import React, { useRef, useEffect } from "react";
import * as THREE from "three";

/**
 * A realistic 3D eyeball that gently sweeps its gaze left↔right.
 * Procedurally generated (no external textures): a bright white sclera sphere
 * with faint veins + a self-lit, detailed iris (radial fibers, limbal ring,
 * pupil, catch-light) and a glossy clear-coat sheen for a "wet" look.
 * Respects prefers-reduced-motion (holds a forward gaze when set).
 */

function createIrisTexture(irisColor = "#1f7ae0") {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const cx = size / 2;
  const cy = size / 2;
  const irisR = size * 0.49;

  // Background blends with the iris rim so no dark ring shows on the disc edge
  ctx.fillStyle = "#06233f";
  ctx.fillRect(0, 0, size, size);

  // Iris radial gradient
  const g = ctx.createRadialGradient(cx, cy, irisR * 0.18, cx, cy, irisR);
  g.addColorStop(0, "#d6ecff");
  g.addColorStop(0.32, "#4aa3e8");
  g.addColorStop(0.62, irisColor);
  g.addColorStop(0.9, "#0d3b66");
  g.addColorStop(1, "#06233f");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Bright radial fibers
  for (let i = 0; i < 260; i++) {
    const a = (i / 260) * Math.PI * 2;
    const r1 = irisR * 0.2;
    const r2 = irisR * (0.82 + Math.random() * 0.18);
    const wob = (Math.random() - 0.5) * 7;
    ctx.strokeStyle = `rgba(220,240,255,${0.05 + Math.random() * 0.13})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2 + wob, cy + Math.sin(a) * r2 + wob);
    ctx.stroke();
  }
  // Dark fibers for depth
  for (let i = 0; i < 130; i++) {
    const a = Math.random() * Math.PI * 2;
    const r1 = irisR * 0.24;
    const r2 = irisR * (0.7 + Math.random() * 0.28);
    ctx.strokeStyle = `rgba(4,22,44,${0.12 + Math.random() * 0.18})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }

  // Limbal ring (dark outer edge of iris)
  ctx.lineWidth = size * 0.022;
  ctx.strokeStyle = "rgba(2,10,22,0.8)";
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  // Pupil
  const pg = ctx.createRadialGradient(cx, cy, 1, cx, cy, irisR * 0.4);
  pg.addColorStop(0, "#0a151f");
  pg.addColorStop(0.7, "#000000");
  pg.addColorStop(1, "#000000");
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.4, 0, Math.PI * 2);
  ctx.fill();

  // Catch-light highlight (gives it life + a wet look)
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.ellipse(cx - irisR * 0.26, cy - irisR * 0.3, irisR * 0.11, irisR * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.beginPath();
  ctx.arc(cx + irisR * 0.18, cy + irisR * 0.22, irisR * 0.05, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

function createScleraTexture() {
  const w = 1024;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fbfaf8";
  ctx.fillRect(0, 0, w, h);
  // Soft warm shading toward poles
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "rgba(214,205,200,0.4)");
  grad.addColorStop(0.5, "rgba(255,255,255,0)");
  grad.addColorStop(1, "rgba(214,205,200,0.4)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Faint red veins kept very light so the sclera stays clean
  for (let i = 0; i < 36; i++) {
    const x = Math.random() * w;
    const y = h * 0.5 + (Math.random() - 0.5) * h * 0.55;
    ctx.strokeStyle = `rgba(196,84,84,${0.05 + Math.random() * 0.07})`;
    ctx.lineWidth = 0.8 + Math.random();
    ctx.beginPath();
    ctx.moveTo(x, y);
    let px = x;
    let py = y;
    const steps = 4 + Math.floor(Math.random() * 4);
    for (let s = 0; s < steps; s++) {
      px += (Math.random() - 0.5) * 38;
      py += (Math.random() - 0.5) * 26;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  return new THREE.CanvasTexture(c);
}

export default function RotatingEye({ irisColor = "#1f7ae0" }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.z = 3.1;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const eye = new THREE.Group();
    scene.add(eye);

    // Sclera — bright white with a glossy clear-coat sheen (no transmission → no gray haze)
    const scleraTex = createScleraTexture();
    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 64),
      new THREE.MeshPhysicalMaterial({
        map: scleraTex,
        roughness: 0.35,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      })
    );
    eye.add(sclera);

    // Iris — self-lit so colours stay vivid, recessed slightly behind the front
    const irisTex = createIrisTexture(irisColor);
    const iris = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 64),
      new THREE.MeshStandardMaterial({
        map: irisTex,
        emissive: 0xffffff,
        emissiveMap: irisTex,
        emissiveIntensity: 0.35,
        roughness: 0.4,
        metalness: 0,
      })
    );
    iris.position.z = 0.87;
    eye.add(iris);

    // Lighting — bright enough that the sclera reads white, with a teal rim
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const hemi = new THREE.HemisphereLight(0xeaf4ff, 0x33424f, 0.7);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(-2.5, 3, 4);
    scene.add(key);
    const rim = new THREE.PointLight(0x14b8a6, 0.9, 25);
    rim.position.set(3.5, -1.5, 2.5);
    scene.add(rim);

    let frameId;
    const startT = performance.now();
    const animate = () => {
      const t = (performance.now() - startT) / 1000;
      if (reduceMotion) {
        eye.rotation.set(0, 0, 0);
      } else {
        // Gentle gaze sweep, kept modest so the iris stays visible
        eye.rotation.y = Math.sin(t * 0.55) * 0.34;
        eye.rotation.x = Math.sin(t * 0.4) * 0.07;
      }
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    const handleResize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      scleraTex.dispose();
      irisTex.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      renderer.dispose();
      if (renderer.domElement && mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [irisColor]);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" />;
}
