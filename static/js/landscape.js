"use strict";

// Paint the distant forest only on load and resize, separately from the snow.
(() => {
    const canvas = document.querySelector("#landscape");
    const ctx = canvas.getContext("2d");
    const circle = Math.PI * 2;

    function glow(x, y, radius, color) {
        const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
        light.addColorStop(0, color);
        light.addColorStop(1, "#ffd26600");
        ctx.fillStyle = light;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    function star() {
        glow(0, 1, 37, "#ffb834a6");
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = (i / 10 - .25) * circle;
            const r = i % 2 === 0 ? 14 : 6.5;
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        const gold = ctx.createLinearGradient(0, -11, 3, 13);
        gold.addColorStop(0, "#fffdd7");
        gold.addColorStop(.5, "#ffe185");
        gold.addColorStop(1, "#f8a12c");
        ctx.fillStyle = gold;
        ctx.fill();
        ctx.strokeStyle = "#fff7b4";
        ctx.lineWidth = 1.2;
        ctx.stroke();
    }

    // Each tier has its own snow cap, hanging branches and strand of lamps.
    function pine(x, top, height, lit, distant) {
        ctx.save();
        ctx.translate(x, top);
        ctx.scale(height / 300, height / 300);
        const layers = [6, 48, 96, 148, 202];
        const needles = ctx.createLinearGradient(-85, 0, 85, 0);
        needles.addColorStop(0, "#063944");
        needles.addColorStop(.46, "#0a5d53");
        needles.addColorStop(1, "#042f39");
        const frost = ctx.createLinearGradient(-86, 0, 72, 16);
        frost.addColorStop(0, "#88bec7");
        frost.addColorStop(.46, "#effffe");
        frost.addColorStop(1, "#70abb6");
        ctx.fillStyle = distant || "#0a3840";
        ctx.fillRect(-9, 267, 18, 35);
        for (let i = 4; i >= 0; i--) {
            const y = layers[i], r = 33 + 14 * i, h = 68 + i * 5;
            ctx.save();
            ctx.translate(0, y);
            ctx.beginPath();
            ctx.moveTo(0, -7);
            ctx.bezierCurveTo(-r * .24, 18, -r * .54, h * .73, -r, h * .88);
            ctx.quadraticCurveTo(-r, h * .98, -r * .56, h * .92);
            ctx.quadraticCurveTo(-r * .74, h * 1.08, -r * .13, h * .97);
            ctx.quadraticCurveTo(r * .28, h * 1.07, r * .22, h * .96);
            ctx.quadraticCurveTo(r * .73, h * 1.05, r * .6, h * .92);
            ctx.quadraticCurveTo(r, h * .98, r, h * .88);
            ctx.bezierCurveTo(r * .5, h * .63, r * .35, 24, 0, -7);
            ctx.fillStyle = distant || needles;
            ctx.fill();
            if (!distant) {
                ctx.save();
                ctx.scale(.95, .87);
                ctx.beginPath();
                ctx.moveTo(0, -12);
                ctx.bezierCurveTo(-r * .22, 4, -r * .35, h * .36, -r * .91, h * .69);
                ctx.bezierCurveTo(-r * 1.1, h * .83, -r * .71, h * .8, -r * .43, h * .68);
                ctx.bezierCurveTo(-r * .69, h * .86, -r * .19, h * .87, 0, h * .73);
                ctx.bezierCurveTo(r * .14, h * .85, r * .61, h * .84, r * .45, h * .68);
                ctx.bezierCurveTo(r * .88, h * .81, r * 1.07, h * .76, r * .83, h * .64);
                ctx.quadraticCurveTo(r * .35, h * .37, 0, -12);
                ctx.fillStyle = frost;
                ctx.fill();
                ctx.restore();
            }
            if (lit) {
                const count = 5 + 2 * i;
                for (let j = 0; j < count; j++) {
                    const u = (j / (count - 1) - .5) * 1.74;
                    const px = u * r;
                    const py = h * (.865 - .13 * u * u + (i % 2 ? .042 : -.042) * u);
                    const red = (j + i) % 4 === 0;
                    glow(px, py, 12, red ? "#ff65468c" : "#ffb541b8");
                    ctx.fillStyle = red ? "#ff7664" : "#fff4b4";
                    ctx.beginPath();
                    ctx.arc(px, py, red ? 3.2 : 2.6, 0, circle);
                    ctx.fill();
                }
            }
            ctx.restore();
        }
        if (lit) star();
        ctx.restore();
    }

    function paint() {
        const w = innerWidth, h = innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (w <= 760) return;

        // The banks taper toward the centre to leave the privacy note readable.
        const margin = w > 1060 ? Math.max((w - 1000) / 2, .09 * w) : .06 * w;
        const treeHeight = Math.min(h * .39, margin * 2.05, 394);
        const edge = Math.min(h * .145, 130);
        for (const right of [false, true]) {
            ctx.save();
            if (right) {
                ctx.translate(w, 0);
                ctx.scale(-1, 1);
            }
            const span = Math.min(w * .47, Math.max(margin * 2.5, 290));
            for (let row = 0; row < 2; row++) {
                const color = row ? "#0c4247" : "#307674";
                for (let i = 0; i < 18; i++) {
                    const u = i / 18, x = span * u;
                    const height = (1 - u) * (.52 + .22 * Math.sin(i * 32.1 + row + Number(right))) * treeHeight;
                    const bottom = h - edge * (1 - u) ** 2 * (row ? .62 : .93);
                    pine(x, bottom - height, height, false, color);
                }
                ctx.beginPath();
                ctx.moveTo(0, h);
                ctx.lineTo(0, h - edge * (row ? .62 : .93));
                ctx.quadraticCurveTo(span * .45, h - edge * .14, span, h + 14);
                ctx.fillStyle = color;
                ctx.fill();
            }
            const x = Math.min(margin * .45, 150);
            const height = treeHeight * (right ? .88 : 1);
            const base = h - edge * .56;
            pine(x, base - height, height, true, null);
            if (margin > 128) {
                const small = height * (right ? .63 : .49);
                pine(margin * .91, h - edge * .24 - small, small, false, null);
            }
            for (let i = 0; i < 2; i++) {
                const snow = ctx.createLinearGradient(0, h - edge * .6, 0, h + 12);
                snow.addColorStop(0, i ? "#fff" : "#b7e2e7");
                snow.addColorStop(1, i ? "#b9e4ea" : "#6897ac");
                ctx.beginPath();
                ctx.moveTo(0, h);
                ctx.lineTo(0, h - edge * (i ? .34 : .6));
                ctx.bezierCurveTo(span * .23, h - edge * (i ? .21 : .79),
                    span * .65, h - edge * (i ? .36 : .16), span * .95, h + 12);
                ctx.fillStyle = snow;
                ctx.fill();
            }
            ctx.restore();
        }
    }
    window.addEventListener("resize", paint);
    paint();
})();
