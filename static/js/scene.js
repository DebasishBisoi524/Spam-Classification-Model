"use strict";

// The form never depends on WebGL. If rendering is unavailable, keep the
// locally rendered still and the same pointer and keyboard controls.
window.mailScene = (() => {
    const art = document.querySelector("#art");
    const model = document.querySelector("#model");
    const canvas = document.querySelector("#scene");
    const poster = document.querySelector("#poster");
    const pause = document.querySelector("#pause");
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const turn = Math.PI * 2;

    function buildScene(T, context) {
        const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
        const scene = new T.Scene();
        const camera = new T.PerspectiveCamera(20, 1, 1, 2000);
        camera.position.z = 860;

        function group(parent, x = 0, y = 0, z = 0) {
            const node = new T.Group();
            node.position.set(x, y, z);
            parent.add(node);
            return node;
        }

        // Material capture textures describe studio lighting on a sphere.
        // Three.js samples them using the surface normal as the model turns.
        function texture(paint, size = 256) {
            const surface = document.createElement("canvas");
            surface.width = surface.height = size;
            const ctx = surface.getContext("2d");
            ctx.scale(size / 256, size / 256);
            paint(ctx);
            const map = new T.CanvasTexture(surface);
            map.colorSpace = T.SRGBColorSpace;
            return map;
        }

        function glaze(light, middle, shadow, shine = .5) {
            return texture(ctx => {
                const gradient = ctx.createLinearGradient(64, 2, 188, 249);
                gradient.addColorStop(0, light);
                gradient.addColorStop(.47, middle);
                gradient.addColorStop(.9, shadow);
                gradient.addColorStop(1, middle);
                ctx.fillStyle = gradient;
                ctx.fillRect(0, 0, 256, 256);
                const edge = ctx.createRadialGradient(128, 128, 85, 128, 128, 128);
                edge.addColorStop(0, "#ffffff00");
                edge.addColorStop(.66, "#efffff10");
                edge.addColorStop(1, "#dcfffdb0");
                ctx.fillStyle = edge;
                ctx.fillRect(0, 0, 256, 256);
                for (const [x, y, w, h, strength] of [
                    [74, 53, 66, 40, .34], [83, 42, 53, 15, .82], [222, 93, 9, 51, .56]
                ]) {
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.rotate(-.49);
                    ctx.scale(w, h);
                    const highlight = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
                    highlight.addColorStop(0, "white");
                    highlight.addColorStop(1, "#ffffff00");
                    ctx.globalAlpha = strength * shine;
                    ctx.fillStyle = highlight;
                    ctx.fillRect(-1, -1, 2, 2);
                    ctx.restore();
                }
            });
        }

        const mint = glaze("#b4ffda", "#58daae", "#10806c", .9);
        const paleMint = glaze("#dbffea", "#86f1bf", "#22a287", .7);
        const jade = glaze("#86ffd3", "#19b990", "#00574b", 1);
        const emerald = glaze("#30df9f", "#00a473", "#003f33", 1);
        const coral = glaze("#ffad78", "#ed5a3c", "#a52624", .8);
        const red = glaze("#ff875b", "#dd3d28", "#8a221f", .8);
        const pearl = glaze("#ffffff", "#fffffc", "#a5c9c5", .35);
        const ink = glaze("#b9ddd4", "#95bdb7", "#649f96", .5);
        const gold = glaze("#fff3a2", "#ffca3d", "#f48612", .87);

        // A small shadow map in each part's own coordinates gives soft contact
        // shadows between the paper folds without a per-frame shadow pass.
        function surfaceMap(paint) {
            return texture(ctx => {
                ctx.fillStyle = "white";
                ctx.fillRect(0, 0, 256, 256);
                ctx.translate(128, 128);
                ctx.scale(1.25, -1.25);
                paint(ctx);
            }, 512);
        }

        function shade(ctx, x, y, w, h, color) {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(w, h);
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
            g.addColorStop(0, color);
            g.addColorStop(1, "white");
            ctx.globalCompositeOperation = "multiply";
            ctx.fillStyle = g;
            ctx.fillRect(-1, -1, 2, 2);
            ctx.restore();
        }

        function solid(parent, path, matcap, depth, bevel, z, map = null) {
            const raw = new T.ExtrudeGeometry(path, {
                depth, bevelThickness: bevel, bevelSize: bevel,
                bevelSegments: 7, curveSegments: 12, steps: 1
            });
            // Smooth the bevels but keep adjacent pieces independent.
            raw.deleteAttribute("normal");
            raw.deleteAttribute("uv");
            const geometry = T.mergeVertices(raw);
            raw.dispose();
            geometry.computeVertexNormals();
            if (map) {
                const pos = geometry.getAttribute("position");
                const uv = new Float32Array(pos.count * 2);
                for (let i = 0; i < pos.count; i++) {
                    uv[2 * i] = .5 + pos.getX(i) / 204.8;
                    uv[2 * i + 1] = .5 + pos.getY(i) / 204.8;
                }
                geometry.setAttribute("uv", new T.BufferAttribute(uv, 2));
            }
            const mesh = new T.Mesh(geometry, new T.MeshMatcapMaterial({ matcap, map }));
            mesh.position.z = z;
            parent.add(mesh);
            return mesh;
        }

        function rect(width, height, radius) {
            const x = width / 2, y = height / 2, r = radius;
            return new T.Shape().moveTo(-x + r, -y).lineTo(x - r, -y)
                .quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r)
                .quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y)
                .quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r)
                .quadraticCurveTo(-x, -y, -x + r, -y);
        }

        const pivot = group(scene);
        const envelope = group(pivot, -12, 0, 0);
        envelope.rotation.set(-.15, -.27, .145, "ZYX");

        // Back flap, letter and address lines.
        const back = new T.Shape().moveTo(-88, -64).lineTo(-88, 17)
            .quadraticCurveTo(-88, 23, -81, 28).lineTo(-12, 83)
            .quadraticCurveTo(0, 92, 12, 83).lineTo(81, 28)
            .quadraticCurveTo(88, 23, 88, 17).lineTo(88, -64)
            .quadraticCurveTo(88, -76, 76, -76).lineTo(-76, -76)
            .quadraticCurveTo(-88, -76, -88, -64);
        solid(envelope, back, jade, 6, 5, -16,
            surfaceMap(ctx => shade(ctx, 0, 25, 108, 97, "#006e61")));

        const letter = group(envelope, 0, 20, -1);
        const lines = [[-22, 35, 52], [0, 16, 96], [-10, -3, 76]];
        const paperMap = surfaceMap(ctx => {
            shade(ctx, 15, -64, 143, 78, "#439d87");
            shade(ctx, -48, 48, 48, 18, "#98b4b7");
            for (const [x, y, width] of lines) {
                shade(ctx, x, y - 3, width * .65, 6, "#bcd5d1");
            }
        });
        solid(letter, rect(134, 117, 9), pearl, 3, 3, -2, paperMap);
        for (const [x, y, width] of lines) {
            const line = solid(letter, rect(width - 3, 4.3, 2), ink, 1, 1.7, 5);
            line.position.set(x, y, 5);
        }

        // The hat belongs to the letter, so it rises with the paper.
        const hat = group(letter, -46, 53, 6);
        hat.rotation.z = .19;
        const velvet = glaze("#ff9880", "#f23843", "#8a0720", .44);
        const fleece = glaze("#ffffff", "#fffdf5", "#bfd1dc", .32);
        const cap = new T.Shape().moveTo(-32, 1)
            .bezierCurveTo(-32, 12, -29, 23, -45, 13)
            .quadraticCurveTo(-53, 9, -52, 16)
            .bezierCurveTo(-37, 58, 5, 54, 29, 2)
            .quadraticCurveTo(0, -5, -32, 1);
        solid(hat, cap, velvet, 9, 5, -8, surfaceMap(ctx => {
            shade(ctx, -31, 10, 14, 22, "#9c5264");
            shade(ctx, 14, -7, 52, 33, "#bd6672");
        }));
        const brim = new T.Shape().moveTo(-35, -2)
            .quadraticCurveTo(-37, 3, -32, 5)
            .quadraticCurveTo(0, 12, 31, 5)
            .quadraticCurveTo(36, 3, 34, -3)
            .quadraticCurveTo(33, -9, 28, -8)
            .quadraticCurveTo(0, -3, -29, -9)
            .quadraticCurveTo(-35, -10, -35, -2);
        solid(hat, brim, fleece, 13, 4, -7);
        const pom = new T.Mesh(new T.SphereGeometry(11.6, 32, 24),
            new T.MeshMatcapMaterial({ matcap: fleece }));
        pom.position.set(-52, 9, 3);
        hat.add(pom);

        // Rounded side folds join the pocket to the back.
        for (const side of [-1, 1]) {
            const seam = solid(envelope, rect(7, 88, 3), jade, 22, 3.4, -13);
            seam.position.set(side * 85, -27, -13);
        }
        const pocket = new T.Shape().moveTo(-88, 16)
            .quadraticCurveTo(-88, 22, -82, 18).lineTo(-9, -28)
            .quadraticCurveTo(0, -33, 9, -28).lineTo(82, 18)
            .quadraticCurveTo(88, 22, 88, 16).lineTo(88, -63)
            .quadraticCurveTo(88, -76, 75, -76).lineTo(-75, -76)
            .quadraticCurveTo(-88, -76, -88, -63).closePath();
        const sideMap = surfaceMap(ctx => {
            shade(ctx, 0, -78, 163, 87, "#18977f");
            shade(ctx, 0, -34, 75, 29, "#62b6a4");
            shade(ctx, 84, -56, 75, 74, "#0b816a");
        });
        solid(envelope, pocket, mint, 4, 5, 11, sideMap);

        const front = new T.Shape().moveTo(-82, -71)
            .quadraticCurveTo(-84, -69, -78, -65).lineTo(-14, -21)
            .quadraticCurveTo(0, -11, 14, -21).lineTo(78, -65)
            .quadraticCurveTo(84, -69, 82, -71).quadraticCurveTo(80, -75, 73, -75)
            .lineTo(-73, -75).quadraticCurveTo(-80, -75, -82, -71);
        solid(envelope, front, paleMint, 2, 4.7, 20, surfaceMap(ctx => {
            shade(ctx, 82, -56, 78, 66, "#239b81");
            shade(ctx, 12, -104, 150, 78, "#76c6d1");
        }));

        // A separate beveled badge reacts to the API's actual label.
        const badge = group(pivot, 69, -38, 53);
        const shield = new T.Shape().moveTo(0, 43)
            .bezierCurveTo(6, 43, 14, 35, 34, 31)
            .quadraticCurveTo(40, 30, 40, 24).lineTo(40, 3)
            .bezierCurveTo(40, -20, 22, -35, 5, -43)
            .quadraticCurveTo(0, -46, -5, -43)
            .bezierCurveTo(-22, -35, -40, -20, -40, 3).lineTo(-40, 24)
            .quadraticCurveTo(-40, 30, -34, 31)
            .bezierCurveTo(-14, 35, -6, 43, 0, 43);
        const rim = solid(badge, shield, jade, 7, 6, -8);
        const face = solid(badge, shield, emerald, 3, 4, 6, surfaceMap(ctx => {
            shade(ctx, 4, -10, 28, 22, "#7ca5a0");
            shade(ctx, 18, -45, 115, 79, "#4b8480");
            shade(ctx, 48, 24, 55, 65, "#b3cbcd");
        }));
        face.scale.set(.91, .91, 1);
        const tick = new T.Shape().moveTo(-20, -1).lineTo(-7, -14)
            .quadraticCurveTo(-5, -16, -3, -14).lineTo(20, 11)
            .bezierCurveTo(23, 15, 18, 19, 15, 16).lineTo(-5, -5).lineTo(-15, 4)
            .bezierCurveTo(-19, 8, -24, 3, -20, -1);
        const check = solid(badge, tick, pearl, 3, 2.3, 14);
        const warning = group(badge);
        solid(warning, rect(7, 20, 3.4), pearl, 3, 2.4, 14).position.y = 8;
        solid(warning, rect(7, 7, 3.4), pearl, 3, 2.4, 14).position.y = -13;

        // Small independent objects move at different depths.
        const glint = new T.Shape().moveTo(-1, 15).quadraticCurveTo(-3, 3, -12, 1)
            .quadraticCurveTo(-15, 0, -12, -1).quadraticCurveTo(-3, -3, -1, -15)
            .quadraticCurveTo(0, -19, 1, -15).quadraticCurveTo(3, -3, 12, -1)
            .quadraticCurveTo(15, 0, 12, 1).quadraticCurveTo(3, 3, 1, 15)
            .quadraticCurveTo(0, 19, -1, 15);
        const floaters = [];
        function sparkle(x, y, z, size) {
            const mesh = solid(scene, glint, gold, 2, 2.4, z);
            mesh.scale.setScalar(size);
            floaters.push({ mesh, x, y, z, star: true });
        }
        function bubble(x, y, z, radius, matcap) {
            const mesh = new T.Mesh(new T.SphereGeometry(radius, 32, 20),
                new T.MeshMatcapMaterial({ matcap }));
            scene.add(mesh);
            floaters.push({ mesh, x, y, z });
        }
        sparkle(-139, 12, -15, .68);
        sparkle(99, 73, -45, .62);
        bubble(-122, -48, 23, 6.4, velvet);
        bubble(133, 13, 24, 9, mint);
        bubble(53, 99, -45, 4.7, mint);

        function resize() {
            const w = model.clientWidth, h = model.clientHeight;
            if (!w || !h) return;
            renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2));
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            const height = Math.max(281, 342 / camera.aspect);
            camera.fov = 360 / Math.PI * Math.atan(height / (2 * camera.position.z));
            camera.updateProjectionMatrix();
        }

        function draw({ time, yaw, pitch, lift, state, bounce }) {
            const danger = state === "spam";
            const scanning = state === "loading";
            const bob = Math.sin(time * 1.6);
            pivot.position.y = -9 + 3 * bob + bounce * 4;
            pivot.rotation.set(pitch, yaw, .024 * bob, "YXZ");
            letter.position.y = 20 + lift * 9 + (scanning ? 4 * Math.sin(time * 5) : 0);
            hat.rotation.z = .19 + .025 * bob + .08 * bounce;
            badge.position.y = -36 + 3 * Math.sin(time * 2.2 + .5);
            badge.rotation.set(-.075, -.24 + .10 * Math.sin(time * 1.5), -.145 + .055 * bob);
            badge.scale.setScalar(1 + .12 * bounce);
            check.visible = !danger;
            warning.visible = danger;
            rim.material.matcap = danger ? coral : jade;
            face.material.matcap = danger ? red : emerald;
            floaters.forEach(({ mesh, x, y, z, star }, index) => {
                const phase = 1.8 * time + index * 1.8;
                mesh.position.set(x + Math.cos(phase) * 3 + Math.sin(yaw) * z * .4,
                    y + Math.sin(phase) * 5 - pitch * z * .4, z);
                if (star) mesh.rotation.set(.15, .28 + .4 * Math.sin(phase), -.12 + .2 * Math.cos(phase));
            });
            renderer.render(scene, camera);
        }
        return { resize, draw };
    }

    let view;
    let needsResize = true;
    let state = "ready";
    let filled = false;
    let paused = reduceMotion.matches;
    let visible = true;
    let drag = null;
    let skipClick = false;
    let frame = 0;
    let lastTime = 0;
    let time = 0;
    let yaw = 0, pitch = 0, lift = 0;
    let targetYaw = 0, targetPitch = 0;
    let spinStart = null;
    let bounceStart = null;

    function activateFallback() {
        view = null;
        canvas.hidden = true;
        poster.hidden = false;
        poster.src = state === "spam" ? "assets/warning.webp" : "assets/envelope.webp";
    }

    try {
        const gl = window.THREE && canvas.getContext("webgl2", { antialias: true, alpha: true });
        if (gl) {
            view = buildScene(window.THREE, gl);
        }
    } catch (error) {
        console.warn("Using the fallback illustration.", error);
        activateFallback();
    }
    canvas.addEventListener("webglcontextlost", activateFallback);

    function requestFrame() {
        if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render);
    }

    function render(now) {
        frame = 0;
        const dt = Math.min((now - lastTime) / 1000, .05);
        lastTime = now;
        if (!paused) time += dt;

        const follow = paused || drag ? 1 : 1 - Math.exp(-dt * 10);
        pitch += (targetPitch - pitch) * follow;
        lift += (Number(filled) - lift) * follow;
        if (spinStart !== null) {
            const t = Math.min(1, (time - spinStart) / .98);
            yaw = turn * (t * t * (3 - 2 * t));
            if (t === 1) {
                yaw = 0;
                spinStart = null;
            }
        } else {
            yaw += (targetYaw - yaw) * follow;
        }

        const progress = (time - bounceStart) / .58;
        const bounce = bounceStart === null || progress >= 1 ? 0 : Math.sin(progress * Math.PI);
        if (view) {
            // Resizing clears the WebGL drawing buffer. Always paint it again
            // within this frame, including when idle animation is paused.
            if (needsResize) {
                view.resize();
                needsResize = false;
            }
            view.draw({ time, yaw, pitch, lift, state, bounce });
            canvas.hidden = false;
            poster.hidden = true;
        } else {
            const dy = -4 * Math.sin(time * 1.6) - lift * 5;
            poster.style.transform = 'perspective(700px) translateY(' + dy + 'px) rotateX(' +
                pitch + 'rad) rotateY(' + yaw + 'rad) scale(' + (1 + bounce * .045) + ')';
        }
        if (!paused) requestFrame();
    }

    function resize() {
        needsResize = true;
        requestFrame();
    }

    function setPaused(value) {
        paused = value;
        art.classList.toggle("paused", value);
        document.body.classList.toggle("motion-paused", value);
        window.dispatchEvent(new CustomEvent("motionchange", { detail: { paused: value } }));
        pause.title = value ? "Play animation" : "Pause animation";
        pause.setAttribute("aria-label", pause.title);
        spinStart = bounceStart = null;
        targetYaw = yaw;
        targetPitch = pitch;
        requestFrame();
    }

    function reset() {
        spinStart = null;
        // Take the shortest path back to the front after a drag.
        yaw -= Math.round(yaw / turn) * turn;
        targetYaw = targetPitch = 0;
        requestFrame();
    }

    model.addEventListener("pointerdown", event => {
        if (!event.isPrimary || event.button !== 0) return;
        skipClick = false;
        spinStart = null;
        targetYaw = yaw;
        targetPitch = pitch;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
        model.setPointerCapture(event.pointerId);
    });

    model.addEventListener("pointermove", event => {
        if (drag && drag.id === event.pointerId) {
            const dx = event.clientX - drag.x;
            const dy = event.clientY - drag.y;
            if (Math.hypot(dx, dy) > 5) skipClick = true;
            targetYaw = drag.yaw + dx * turn / model.clientWidth;
            targetPitch = Math.max(-.6, Math.min(.6, drag.pitch + dy * .006));
            requestFrame();
        } else if (!drag && !paused && event.pointerType !== "touch" && spinStart === null) {
            const box = model.getBoundingClientRect();
            targetYaw = (event.clientX - box.left) / box.width * .7 - .35;
            targetPitch = (event.clientY - box.top) / box.height * .42 - .21;
        }
    });

    function endDrag(event) {
        if (drag?.id !== event.pointerId) return;
        drag = null;
        if (!paused) reset();
    }
    model.addEventListener("lostpointercapture", endDrag);
    model.addEventListener("pointercancel", endDrag);
    model.addEventListener("pointerup", endDrag);
    model.addEventListener("pointerleave", () => {
        if (!paused && !drag && spinStart === null) reset();
    });
    model.addEventListener("click", event => {
        if (skipClick && event.detail) return;
        if (paused) {
            targetYaw += Math.PI / 4;
        } else if (spinStart === null) {
            reset();
            spinStart = bounceStart = time;
        }
        requestFrame();
    });
    model.addEventListener("keydown", event => {
        if (event.key === "Home") {
            event.preventDefault();
            return reset();
        }
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        spinStart = null;
        targetYaw += event.key === "ArrowLeft" ? -.3 : .3;
        requestFrame();
    });

    pause.addEventListener("click", () => setPaused(!paused));
    reduceMotion.addEventListener("change", event => setPaused(event.matches));
    new ResizeObserver(resize).observe(model);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) requestFrame();
    }).observe(art);
    document.addEventListener("visibilitychange", requestFrame);
    setPaused(paused);

    return {
        setState(next) {
            if (state === next) return;
            state = next;
            needsResize = true;
            if (!view) activateFallback();
            if (next === "ham" || next === "spam") {
                reset();
                if (!paused) bounceStart = time;
            }
            requestFrame();
        },
        setFilled(value) {
            if (value === filled) return;
            filled = value;
            if (!paused && filled) bounceStart = time;
            requestFrame();
        }
    };
})();
