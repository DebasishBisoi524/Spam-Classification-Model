"use strict";

// Falling snow is independent of both the form and the interactive envelope.
(() => {
    const menu = document.querySelector("#snowMenu");
    const options = document.querySelector("#snowOptions");
    const tip = document.querySelector("#snowTip");
    const canvas = document.querySelector("#snow");
    const TAU = Math.PI * 2;
    const maxCount = 1800;
    const density = 2900; // CSS pixels per flake at the Steady setting
    const fallSpeed = 1;
    const interactionRadius = 145;
    let intensity = Number(options.querySelector("input:checked").value);
    let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, lastTime = 0, time = 0;
    let width = 1, height = 1;
    const flakes = [];
    const sparks = [];
    let pointer = null;

    function showMenu(show) {
        options.hidden = !show;
        menu.setAttribute("aria-expanded", String(show));
    }
    menu.addEventListener("click", () => showMenu(options.hidden));
    document.addEventListener("pointerdown", e => {
        if (!e.target.closest(".snow-control")) showMenu(false);
    }, { passive: true });
    document.addEventListener("focusin", e => {
        if (!e.target.closest(".snow-control")) showMenu(false);
    });
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && !options.hidden) {
            showMenu(false);
            menu.focus();
        }
    });
    options.addEventListener("change", e => {
        intensity = Number(e.target.value);
        update();
    });

    // One texture contains powder, a softly defocused flake and a six-arm crystal.
    // Both the GPU and Canvas fallback use the same artwork and physics.
    function makeSprites() {
        const atlas = document.createElement("canvas");
        atlas.width = 192;
        atlas.height = 64;
        const ctx = atlas.getContext("2d");
        for (const x of [32, 96]) {
            const g = ctx.createRadialGradient(x, 32, 0, x, 32, 31);
            g.addColorStop(0, "white");
            g.addColorStop(x === 32 ? .57 : .2, x === 32 ? "#f3fffffa" : "#f3ffffad");
            g.addColorStop(1, "#e6fffd00");
            ctx.fillStyle = g;
            ctx.fillRect(x - 32, 0, 64, 64);
        }
        ctx.translate(160, 32);
        ctx.strokeStyle = "#fff";
        ctx.lineCap = "round";
        ctx.lineWidth = 3.7;
        for (let i = 0; i < 6; i++) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -28);
            ctx.moveTo(-7, -23);
            ctx.lineTo(0, -16);
            ctx.lineTo(7, -23);
            ctx.stroke();
            ctx.rotate(TAU / 6);
        }
        return atlas;
    }

    const atlas = makeSprites();
    const positions = new Float32Array(maxCount * 3);
    const styles = new Float32Array(maxCount * 3);

    // All flakes share one Three.js Points object and one draw call.
    function webglSnow(T, context) {
        const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
        const scene = new T.Scene();
        const camera = new T.OrthographicCamera(0, 1, 1, 0, 0, 2);
        const geometry = new T.BufferGeometry();
        const position = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
        const style = new T.BufferAttribute(styles, 3).setUsage(T.DynamicDrawUsage);
        geometry.setAttribute("position", position);
        geometry.setAttribute("appearance", style);
        const texture = new T.CanvasTexture(atlas);
        texture.flipY = false;
        const uniforms = {
            sprites: { value: texture },
            pixelRatio: { value: 1 }
        };
        const material = new T.ShaderMaterial({
            uniforms, transparent: true, depthTest: false, depthWrite: false,
            vertexShader: `
                attribute vec3 appearance;
                varying vec3 flake;
                uniform float pixelRatio;
                void main() {
                    gl_Position = projectionMatrix * vec4(position.xy, -1.0, 1.0);
                    gl_PointSize = appearance.x * pixelRatio;
                    flake = vec3(appearance.yz, position.z);
                }`,
            fragmentShader: `
                uniform sampler2D sprites;
                varying vec3 flake;
                void main() {
                    float angle = flake.y;
                    float c = cos(angle), s = sin(angle);
                    vec2 uv = mat2(c,-s,s,c) * (gl_PointCoord - 0.5) + 0.5;
                    if (any(lessThan(uv,vec2(0.0))) || any(greaterThan(uv,vec2(1.0)))) discard;
                    uv.x = (uv.x + flake.x) / 3.0;
                    float alpha = texture2D(sprites, uv).a * flake.z;
                    gl_FragColor = vec4(0.96,1.0,1.0,alpha);
                }`
        });
        const points = new T.Points(geometry, material);
        points.frustumCulled = false;
        scene.add(points);
        return {
            resize(dpr) {
                renderer.setPixelRatio(dpr);
                renderer.setSize(width, height, false);
                uniforms.pixelRatio.value = dpr;
                camera.right = width;
                camera.bottom = height;
                camera.top = 0;
                camera.updateProjectionMatrix();
            },
            draw(count) {
                geometry.setDrawRange(0, count);
                position.needsUpdate = style.needsUpdate = true;
                renderer.render(scene, camera);
            }
        };
    }

    function canvasSnow(target) {
        const ctx = target.getContext("2d");
        return {
            resize(dpr) {
                target.width = width * dpr;
                target.height = height * dpr;
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            },
            draw(count) {
                ctx.clearRect(0, 0, width, height);
                for (let i = 0; i < count * 3; i += 3) {
                    const size = styles[i], kind = styles[i + 1];
                    ctx.globalAlpha = positions[i + 2];
                    if (kind === 2) {
                        ctx.save();
                        ctx.translate(positions[i], positions[i + 1]);
                        ctx.rotate(styles[i + 2]);
                        ctx.drawImage(atlas, 128, 0, 64, 64, -size / 2, -size / 2, size, size);
                        ctx.restore();
                    } else {
                        ctx.drawImage(atlas, kind * 64, 0, 64, 64, positions[i] - size / 2,
                            positions[i + 1] - size / 2, size, size);
                    }
                }
            }
        };
    }

    let view;
    function fallback() {
        // A canvas which has already had a WebGL context needs a fresh element.
        const replacement = canvas.cloneNode(false);
        canvas.replaceWith(replacement);
        view = canvasSnow(replacement);
        resize();
    }
    try {
        const gl = window.THREE && canvas.getContext("webgl2", {
            alpha: true, antialias: false, depth: false, powerPreference: "low-power"
        });
        view = gl ? webglSnow(window.THREE, gl) : canvasSnow(canvas);
        if (gl) canvas.addEventListener("webglcontextlost", fallback, { once: true });
    } catch {
        fallback();
    }

    // A flake's normal path keeps moving while the pointer displaces it.
    // A damped spring eases it back after the gust passes.
    function createFlake() {
        const depth = Math.random();
        const type = Math.random();
        const kind = type < .043 ? 2 : type < .18 ? 1 : 0;
        return {
            x: Math.random() * width, y: Math.random() * height,
            dx: 0, dy: 0, vx: 0, vy: 0,
            depth, kind, phase: Math.random() * TAU,
            size: kind === 2 ? 11 + depth * 11 : kind === 1 ? 5 + depth * 11 : 1.8 + depth ** 2 * 5,
            opacity: kind === 2 ? .35 + .32 * depth : kind === 1 ? .25 + .35 * depth : .38 + .57 * depth
        };
    }

    function gust(f, x, y, push, windX, windY) {
        const vx = f.x + f.dx - x;
        const vy = f.y + f.dy - y;
        const radius = Math.min(interactionRadius, width * .3) * (push ? 1.4 : 1);
        const distance = Math.hypot(vx, vy);
        if (distance > radius) return;
        const amount = (1 - distance / radius) ** 1.45 * (.55 + f.depth * .75);
        const force = push ? 820 : 175;
        const inverse = 1 / Math.max(distance, .2);
        f.vx += amount * (vx * inverse * force + windX * 1.7);
        f.vy += amount * (vy * inverse * force + windY * 1.7 - (push ? 150 : 0));
    }

    // A tap can land between widely spaced flakes, especially on phones.
    // Give each tap a short burst of ice crystals, even on Light.
    function scatter(x, y) {
        if (sparks.length > 32) sparks.splice(0, sparks.length - 32);
        for (let i = 0; i < 16; i++) {
            const angle = TAU * (i + Math.random() * .5) / 16;
            const speed = 55 + Math.random() * 135;
            sparks.push({
                x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 42,
                life: 1, size: i % 6 === 0 ? 15 : 3 + Math.random() * 4
            });
        }
    }

    function interact(event) {
        if (paused || !intensity || !event.isPrimary || event.target.closest?.("dialog,button,a,input,textarea,.checker,.snow-control")) return;
        const x = event.clientX, y = event.clientY;
        const press = event.type === "pointerdown";
        if (pointer && !press && event.timeStamp - pointer.t < 12) return;
        const valid = pointer && !press && event.timeStamp - pointer.t < 120;
        const delta = valid ? Math.max(10, event.timeStamp - pointer.t) : 16;
        const limit = v => Math.max(-85, Math.min(85, 16 * v / delta));
        const windX = valid ? limit(x - pointer.x) : 0;
        const windY = valid ? limit(y - pointer.y) : 0;
        if (press) scatter(x, y);
        for (const f of flakes) gust(f, x, y, press, windX, windY);
        pointer = { x, y, t: event.timeStamp };
    }
    window.addEventListener("pointermove", interact, { passive: true });
    window.addEventListener("pointerdown", interact, { passive: true });

    function draw(dt) {
        time += dt;
        const wind = 9 * Math.sin(.46 * time) + 4;
        const damping = Math.exp(-5.8 * dt);
        for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            const phase = time * (.7 + f.depth) + f.phase;
            f.x += (wind + Math.sin(phase) * 12) * (.48 + f.depth) * dt;
            f.y += fallSpeed * (13 + 41 * f.depth ** 2) * dt;
            f.vx = (f.vx - 11 * f.dx * dt) * damping;
            f.vy = (f.vy - 11 * f.dy * dt) * damping;
            f.dx += f.vx * dt;
            f.dy += f.vy * dt;
            if (f.y > height + 25) {
                f.y = -25;
                f.x = Math.random() * width;
                f.dx = f.dy = f.vx = f.vy = 0;
            }
            if (f.x > width + 20) f.x -= width + 40;
            if (f.x < -20) f.x += width + 40;
            const k = 3 * i;
            const x = f.x + f.dx, y = f.y + f.dy;
            // A quieter area behind the heading keeps the question easy to read.
            const fade = Math.min(1, Math.abs(x - width / 2) / Math.min(305, width * .5));
            positions[k] = x;
            positions[k + 1] = y;
            positions[k + 2] = f.opacity * (.85 + .15 * Math.cos(phase)) * (.25 + .75 * fade);
            styles[k] = f.size;
            styles[k + 1] = f.kind;
            styles[k + 2] = phase * .35;
        }
        let count = flakes.length;
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.life -= dt * 1.3;
            if (s.life <= 0) {
                sparks.splice(i, 1);
                continue;
            }
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.vy += 188 * dt;
            const k = 3 * count++;
            positions[k] = s.x;
            positions[k + 1] = s.y;
            positions[k + 2] = s.life;
            styles[k] = s.size;
            styles[k + 1] = s.size > 10 ? 2 : 0;
            styles[k + 2] = s.life * 3;
        }
        view.draw(count);
    }

    function animate(now) {
        const elapsed = now - lastTime;
        if (elapsed >= 1000 / 50) {
            draw(Math.min(elapsed / 1000, .05));
            lastTime = now;
        }
        frame = requestAnimationFrame(animate);
    }
    function update() {
        cancelAnimationFrame(frame);
        const count = intensity ? Math.min(maxCount - 48, Math.round(Math.max(88, width * height / density) * intensity)) : 0;
        if (count === 0) sparks.length = 0;
        if (flakes.length > count) flakes.length = count;
        while (flakes.length < count) flakes.push(createFlake());
        tip.textContent = paused ? "Animation is paused. Select Play on the envelope to start it."
            : "Move your pointer or tap the sky to scatter snow.";
        lastTime = performance.now();
        draw(0);
        if (count && !paused && !document.hidden) frame = requestAnimationFrame(animate);
    }
    function resize() {
        const w = window.innerWidth, h = window.innerHeight;
        for (const f of flakes) {
            f.x *= w / width;
            f.y *= h / height;
        }
        width = w;
        height = h;
        view.resize(Math.min(window.devicePixelRatio || 1, 1.6));
        update();
    }
    window.addEventListener("resize", resize);
    window.addEventListener("motionchange", e => {
        paused = e.detail.paused;
        update();
    });
    document.addEventListener("visibilitychange", update);
    resize();
})();
