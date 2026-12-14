/**
 * Lightweight 2D canvas confetti celebration overlay.
 * Pointer-events disabled so toddler taps never get blocked.
 * Respects prefers-reduced-motion.
 */
(function (global) {
    'use strict';

    const PALETTE = ['#FF3B4E', '#FFC914', '#1D84FF', '#22C55E', '#FF7A1A', '#9353FF', '#F472B6'];

    class ConfettiOverlay {
        constructor(canvas) {
            this.canvas = canvas;
            this.ctx = canvas ? canvas.getContext('2d') : null;
            this.particles = [];
            this.rafId = null;
            this.reducedMotionQuery = global.matchMedia
                ? global.matchMedia('(prefers-reduced-motion: reduce)')
                : null;
            this._onResize = this._resize.bind(this);
            global.addEventListener('resize', this._onResize);
            this._resize();
        }

        _isReducedMotion() {
            return Boolean(this.reducedMotionQuery && this.reducedMotionQuery.matches);
        }

        _resize() {
            if (!this.canvas || !this.ctx) return;
            const dpr = Math.min(global.devicePixelRatio || 1, 2);
            const width = global.innerWidth || 375;
            const height = global.innerHeight || 667;
            this.canvas.width = Math.floor(width * dpr);
            this.canvas.height = Math.floor(height * dpr);
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            this.width = width;
            this.height = height;
        }

        burst(originX, originY, count) {
            if (!this.ctx) return;
            this._resize();

            const cx = typeof originX === 'number' ? originX : this.width * 0.5;
            const cy = typeof originY === 'number' ? originY : this.height * 0.42;
            const total = count || 36;
            const reduced = this._isReducedMotion();

            for (let i = 0; i < total; i += 1) {
                const angle = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.35;
                const speed = reduced ? 0.5 + Math.random() * 1.2 : 3.5 + Math.random() * 6.5;
                this.particles.push({
                    x: reduced ? cx + Math.cos(angle) * (40 + Math.random() * 90) : cx,
                    y: reduced ? cy + Math.sin(angle) * (40 + Math.random() * 90) : cy,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - (reduced ? 0 : 3.2),
                    size: 7 + Math.random() * 7,
                    color: PALETTE[i % PALETTE.length],
                    isStar: i % 2 === 0,
                    rotation: Math.random() * Math.PI * 2,
                    spin: reduced ? 0 : (Math.random() - 0.5) * 0.22,
                    life: 1,
                    decay: reduced ? 0.025 : 0.014 + Math.random() * 0.008
                });
            }

            if (!this.rafId) {
                this._loop();
            }
        }

        _drawStar(ctx, x, y, r, rot) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rot);
            ctx.beginPath();
            for (let i = 0; i < 5; i += 1) {
                const outerAngle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
                const innerAngle = outerAngle + Math.PI / 5;
                const ox = Math.cos(outerAngle) * r;
                const oy = Math.sin(outerAngle) * r;
                const ix = Math.cos(innerAngle) * (r * 0.48);
                const iy = Math.sin(innerAngle) * (r * 0.48);
                if (i === 0) ctx.moveTo(ox, oy);
                else ctx.lineTo(ox, oy);
                ctx.lineTo(ix, iy);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        _loop() {
            if (!this.ctx) {
                this.rafId = null;
                return;
            }
            const ctx = this.ctx;
            const reduced = this._isReducedMotion();
            ctx.clearRect(0, 0, this.width, this.height);

            const next = [];
            for (let i = 0; i < this.particles.length; i += 1) {
                const p = this.particles[i];
                if (!reduced) {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.vy += 0.19;
                    p.vx *= 0.985;
                    p.rotation += p.spin;
                }
                p.life -= p.decay;
                if (p.life > 0) {
                    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
                    ctx.fillStyle = p.color;
                    if (p.isStar) {
                        this._drawStar(ctx, p.x, p.y, p.size, p.rotation);
                    } else {
                        ctx.beginPath();
                        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    next.push(p);
                }
            }
            ctx.globalAlpha = 1;
            this.particles = next;

            if (this.particles.length > 0) {
                this.rafId = global.requestAnimationFrame(this._loop.bind(this));
            } else {
                this.rafId = null;
            }
        }
    }

    global.ConfettiOverlay = ConfettiOverlay;
})(window);
