/**
 * Crisp inline SVG artwork factory for Little Explorer.
 * Zero external image/icon/font dependencies — looks identical across all OSes.
 */
(function (global) {
    'use strict';

    function svgWrap(viewBox, inner, className) {
        const cls = className ? ' class="' + className + '"' : '';
        return '<svg viewBox="' + viewBox + '"' + cls + ' aria-hidden="true" focusable="false">' + inner + '</svg>';
    }

    const SHAPE_PATHS = {
        circle: function () {
            return '<circle cx="60" cy="60" r="44" />';
        },
        square: function () {
            return '<rect x="18" y="18" width="84" height="84" rx="18" ry="18" />';
        },
        triangle: function () {
            return '<path d="M60 14 L106 98 Q109 104 102 104 L18 104 Q11 104 14 98 Z" />';
        },
        star: function () {
            return '<path d="M60 11 L73 41 L106 44 L81 66 L89 99 L60 82 L31 99 L39 66 L14 44 L47 41 Z" stroke-linejoin="round" />';
        },
        heart: function () {
            return '<path d="M60 102 C60 102 14 73 14 43 C14 26 27 15 42 15 C51 15 57 20 60 27 C63 20 69 15 78 15 C93 15 106 26 106 43 C106 73 60 102 60 102 Z" />';
        },
        diamond: function () {
            return '<path d="M60 12 L106 60 L60 108 L14 60 Z" stroke-linejoin="round" />';
        }
    };

    function cuteFace(cyOffset, mouthYOffset, scale) {
        const cy = 58 + (cyOffset || 0);
        const my = 71 + (mouthYOffset || 0);
        const s = scale || 1;
        const eyeOffset = 15 * s;
        return (
            '<circle cx="' + (60 - eyeOffset) + '" cy="' + cy + '" r="' + (4.4 * s) + '" fill="#1E293B" />' +
            '<circle cx="' + (60 + eyeOffset) + '" cy="' + cy + '" r="' + (4.4 * s) + '" fill="#1E293B" />' +
            '<circle cx="' + (60 - eyeOffset - 1.3) + '" cy="' + (cy - 1.5) + '" r="' + (1.5 * s) + '" fill="#FFFFFF" />' +
            '<circle cx="' + (60 + eyeOffset - 1.3) + '" cy="' + (cy - 1.5) + '" r="' + (1.5 * s) + '" fill="#FFFFFF" />' +
            '<path d="M' + (60 - 7 * s) + ' ' + my + ' Q60 ' + (my + 8 * s) + ' ' + (60 + 7 * s) + ' ' + my + '" fill="none" stroke="#1E293B" stroke-width="' + (3.6 * s) + '" stroke-linecap="round" />'
        );
    }

    function createMascotSvg(mood) {
        const isCheering = mood === 'cheer';
        const leftWing = isCheering
            ? '<ellipse cx="22" cy="58" rx="12" ry="18" transform="rotate(-38 22 58)" fill="#FACC15" stroke="#D97706" stroke-width="3" />'
            : '<ellipse cx="23" cy="70" rx="11" ry="17" transform="rotate(20 23 70)" fill="#FACC15" stroke="#D97706" stroke-width="3" />';
        const rightWing = isCheering
            ? '<ellipse cx="98" cy="58" rx="12" ry="18" transform="rotate(38 98 58)" fill="#FACC15" stroke="#D97706" stroke-width="3" />'
            : '<ellipse cx="99" cy="67" rx="12" ry="17" transform="rotate(-35 99 67)" fill="#FACC15" stroke="#D97706" stroke-width="3" />';

        return svgWrap('0 0 120 120',
            '<ellipse cx="60" cy="108" rx="28" ry="7" fill="rgba(15, 23, 42, 0.12)" />' +
            '<path d="M52 20 Q60 6 68 20" fill="#FDE047" stroke="#D97706" stroke-width="3" stroke-linecap="round" />' +
            '<path d="M59 17 Q69 8 73 21" fill="#FDE047" stroke="#D97706" stroke-width="3" stroke-linecap="round" />' +
            leftWing + rightWing +
            '<circle cx="60" cy="64" r="36" fill="#FDE047" stroke="#D97706" stroke-width="3.5" />' +
            '<ellipse cx="60" cy="79" rx="22" ry="17" fill="#FEF08A" />' +
            '<circle cx="40" cy="64" r="6" fill="#FB7185" opacity="0.55" />' +
            '<circle cx="80" cy="64" r="6" fill="#FB7185" opacity="0.55" />' +
            '<circle cx="46" cy="54" r="5.2" fill="#1E293B" />' +
            '<circle cx="74" cy="54" r="5.2" fill="#1E293B" />' +
            '<circle cx="44.5" cy="52" r="2" fill="#FFFFFF" />' +
            '<circle cx="72.5" cy="52" r="2" fill="#FFFFFF" />' +
            '<path d="M51 64 Q60 58 69 64 Q60 76 51 64 Z" fill="#FB923C" stroke="#C2410C" stroke-width="2.5" stroke-linejoin="round" />' +
            '<path d="M46 98 L40 107 M46 98 L48 107 M74 98 L72 107 M74 98 L80 107" stroke="#EA580C" stroke-width="4" stroke-linecap="round" />',
            'svg-mascot'
        );
    }

    function createColourSplatSvg(colour, withFace) {
        const face = withFace ? cuteFace(2, 2, 0.95) : '';
        // Shade rounds: light/dark variants carry a dot pattern in
        // addition to colour, so discrimination does not rely on
        // colour alone. Applied identically to prompt and choices.
        let shadeDots = '';
        if (colour.variant === 'light') {
            shadeDots =
                '<circle cx="34" cy="52" r="5" fill="#FFFFFF" opacity="0.65" />' +
                '<circle cx="88" cy="56" r="5" fill="#FFFFFF" opacity="0.65" />' +
                '<circle cx="60" cy="94" r="5" fill="#FFFFFF" opacity="0.65" />';
        } else if (colour.variant === 'dark') {
            shadeDots =
                '<circle cx="34" cy="52" r="5.5" fill="rgba(15,23,42,0.28)" />' +
                '<circle cx="88" cy="56" r="5.5" fill="rgba(15,23,42,0.28)" />' +
                '<circle cx="60" cy="94" r="5.5" fill="rgba(15,23,42,0.28)" />';
        }
        return svgWrap('0 0 120 120',
            '<path d="M60 12 C74 12 80 24 91 22 C104 20 110 34 102 47 C112 58 108 77 95 81 C97 96 81 107 66 99 C55 110 36 105 33 91 C17 90 11 73 21 60 C11 46 21 26 36 28 C41 16 50 12 60 12 Z" ' +
            'fill="' + colour.hex + '" stroke="' + colour.darkHex + '" stroke-width="4" stroke-linejoin="round" />' +
            '<ellipse cx="43" cy="34" rx="10" ry="5.5" transform="rotate(-25 43 34)" fill="#FFFFFF" opacity="0.45" />' +
            '<circle cx="31" cy="45" r="3.5" fill="#FFFFFF" opacity="0.4" />' +
            shadeDots +
            face,
            'svg-colour-splat'
        );
    }

    function createCountingObjectSvg(themeId) {
        switch (themeId) {
            case 'apple':
                return svgWrap('0 0 120 120',
                    '<path d="M60 28 Q62 14 70 12" fill="none" stroke="#78350F" stroke-width="5" stroke-linecap="round" />' +
                    '<path d="M62 24 Q82 10 86 24 Q74 34 62 24 Z" fill="#22C55E" stroke="#15803D" stroke-width="2.5" />' +
                    '<path d="M60 32 C42 26 22 38 22 63 C22 88 40 106 54 103 C58 102 62 102 66 103 C80 106 98 88 98 63 C98 38 78 26 60 32 Z" fill="#FF3B4E" stroke="#B91C1C" stroke-width="4" />' +
                    '<ellipse cx="40" cy="49" rx="7" ry="12" transform="rotate(-18 40 49)" fill="#FFFFFF" opacity="0.38" />' +
                    cuteFace(5, 5, 0.9),
                    'svg-count-obj'
                );
            case 'star':
                return svgWrap('0 0 120 120',
                    '<path d="M60 11 L73 41 L106 44 L81 66 L89 99 L60 82 L31 99 L39 66 L14 44 L47 41 Z" fill="#FACC15" stroke="#D97706" stroke-width="4.5" stroke-linejoin="round" />' +
                    '<circle cx="42" cy="64" r="5" fill="#FB7185" opacity="0.45" />' +
                    '<circle cx="78" cy="64" r="5" fill="#FB7185" opacity="0.45" />' +
                    cuteFace(1, 1, 0.85),
                    'svg-count-obj'
                );
            case 'duck':
                return svgWrap('0 0 120 120',
                    '<ellipse cx="62" cy="76" rx="34" ry="26" fill="#FDE047" stroke="#D97706" stroke-width="4" />' +
                    '<circle cx="46" cy="44" r="22" fill="#FDE047" stroke="#D97706" stroke-width="4" />' +
                    '<path d="M26 44 L13 48 Q12 54 27 54 Z" fill="#FB923C" stroke="#C2410C" stroke-width="3" stroke-linejoin="round" />' +
                    '<circle cx="41" cy="39" r="4" fill="#1E293B" />' +
                    '<circle cx="39.7" cy="37.7" r="1.5" fill="#FFFFFF" />' +
                    '<path d="M58 67 Q78 65 82 77 Q67 87 56 77 Z" fill="#FACC15" stroke="#D97706" stroke-width="3" />',
                    'svg-count-obj'
                );
            case 'strawberry':
                return svgWrap('0 0 120 120',
                    '<path d="M30 38 C28 68 46 104 60 106 C74 104 92 68 90 38 C80 28 40 28 30 38 Z" fill="#FF476F" stroke="#BE123C" stroke-width="4" />' +
                    '<path d="M35 34 L48 22 L60 32 L72 22 L85 34 L69 40 L60 34 L51 40 Z" fill="#22C55E" stroke="#15803D" stroke-width="3" stroke-linejoin="round" />' +
                    '<circle cx="42" cy="52" r="2.2" fill="#FDE047" />' +
                    '<circle cx="78" cy="52" r="2.2" fill="#FDE047" />' +
                    '<circle cx="45" cy="84" r="2.2" fill="#FDE047" />' +
                    '<circle cx="75" cy="84" r="2.2" fill="#FDE047" />' +
                    '<circle cx="60" cy="92" r="2.2" fill="#FDE047" />' +
                    cuteFace(5, 4, 0.85),
                    'svg-count-obj'
                );
            case 'ladybug':
                return svgWrap('0 0 120 120',
                    '<path d="M48 26 L38 14 M72 26 L82 14" stroke="#1E293B" stroke-width="4" stroke-linecap="round" />' +
                    '<circle cx="60" cy="36" r="17" fill="#1E293B" />' +
                    '<circle cx="60" cy="68" r="34" fill="#EF4444" stroke="#991B1B" stroke-width="4" />' +
                    '<line x1="60" y1="36" x2="60" y2="102" stroke="#1E293B" stroke-width="4" />' +
                    '<circle cx="42" cy="58" r="6" fill="#1E293B" />' +
                    '<circle cx="78" cy="58" r="6" fill="#1E293B" />' +
                    '<circle cx="46" cy="81" r="5" fill="#1E293B" />' +
                    '<circle cx="74" cy="81" r="5" fill="#1E293B" />' +
                    '<circle cx="53" cy="33" r="3" fill="#FFFFFF" />' +
                    '<circle cx="67" cy="33" r="3" fill="#FFFFFF" />',
                    'svg-count-obj'
                );
            case 'cupcake':
            default:
                return svgWrap('0 0 120 120',
                    '<path d="M32 64 L88 64 L80 104 L40 104 Z" fill="#F59E0B" stroke="#B45309" stroke-width="4" stroke-linejoin="round" />' +
                    '<line x1="48" y1="66" x2="50" y2="102" stroke="#D97706" stroke-width="3" />' +
                    '<line x1="72" y1="66" x2="70" y2="102" stroke="#D97706" stroke-width="3" />' +
                    '<path d="M26 62 C26 42 42 32 60 32 C78 32 94 42 94 62 C84 68 72 62 60 66 C48 62 36 68 26 62 Z" fill="#F472B6" stroke="#BE185D" stroke-width="4" stroke-linejoin="round" />' +
                    '<circle cx="60" cy="24" r="9" fill="#EF4444" stroke="#991B1B" stroke-width="3" />' +
                    '<circle cx="44" cy="48" r="3" fill="#FDE047" />' +
                    '<circle cx="75" cy="48" r="3" fill="#60A5FA" />' +
                    '<circle cx="60" cy="52" r="3" fill="#FFFFFF" />',
                    'svg-count-obj'
                );
        }
    }

    function createAnimalSvg(animalId) {
        switch (animalId) {
            case 'dog':
                return svgWrap('0 0 120 120',
                    '<ellipse cx="26" cy="58" rx="14" ry="28" transform="rotate(14 26 58)" fill="#92400E" stroke="#451A03" stroke-width="3.5" />' +
                    '<ellipse cx="94" cy="58" rx="14" ry="28" transform="rotate(-14 94 58)" fill="#92400E" stroke="#451A03" stroke-width="3.5" />' +
                    '<circle cx="60" cy="60" r="36" fill="#F59E0B" stroke="#78350F" stroke-width="4" />' +
                    '<ellipse cx="60" cy="72" rx="21" ry="16" fill="#FDE68A" />' +
                    '<circle cx="46" cy="52" r="5" fill="#1E293B" />' +
                    '<circle cx="74" cy="52" r="5" fill="#1E293B" />' +
                    '<circle cx="44.5" cy="50" r="1.8" fill="#FFFFFF" />' +
                    '<circle cx="72.5" cy="50" r="1.8" fill="#FFFFFF" />' +
                    '<ellipse cx="60" cy="65" rx="8" ry="6" fill="#1E293B" />' +
                    '<path d="M52 74 Q60 82 68 74" fill="none" stroke="#78350F" stroke-width="3.5" stroke-linecap="round" />' +
                    '<path d="M55 77 Q60 88 65 77 Z" fill="#FB7185" />',
                    'svg-animal'
                );
            case 'cat':
                return svgWrap('0 0 120 120',
                    '<path d="M26 52 L24 20 L49 34 Z" fill="#FDBA74" stroke="#9A3412" stroke-width="4" stroke-linejoin="round" />' +
                    '<path d="M94 52 L96 20 L71 34 Z" fill="#FDBA74" stroke="#9A3412" stroke-width="4" stroke-linejoin="round" />' +
                    '<path d="M30 46 L29 28 L44 36 Z" fill="#FDA4AF" />' +
                    '<path d="M90 46 L91 28 L76 36 Z" fill="#FDA4AF" />' +
                    '<circle cx="60" cy="64" r="35" fill="#FED7AA" stroke="#9A3412" stroke-width="4" />' +
                    '<circle cx="46" cy="58" r="5" fill="#1E293B" />' +
                    '<circle cx="74" cy="58" r="5" fill="#1E293B" />' +
                    '<circle cx="44.5" cy="56" r="1.8" fill="#FFFFFF" />' +
                    '<circle cx="72.5" cy="56" r="1.8" fill="#FFFFFF" />' +
                    '<polygon points="55,66 65,66 60,72" fill="#FB7185" />' +
                    '<path d="M52 75 Q60 81 68 75" fill="none" stroke="#7C2D12" stroke-width="3.2" stroke-linecap="round" />' +
                    '<path d="M20 64 L38 66 M20 72 L38 71 M100 64 L82 66 M100 72 L82 71" stroke="#9A3412" stroke-width="2.8" stroke-linecap="round" />',
                    'svg-animal'
                );
            case 'duck':
                return svgWrap('0 0 120 120',
                    '<circle cx="60" cy="62" r="36" fill="#FDE047" stroke="#CA8A04" stroke-width="4" />' +
                    '<path d="M53 27 Q60 15 68 27" fill="#FDE047" stroke="#CA8A04" stroke-width="3.5" stroke-linecap="round" />' +
                    '<circle cx="45" cy="54" r="5" fill="#1E293B" />' +
                    '<circle cx="75" cy="54" r="5" fill="#1E293B" />' +
                    '<circle cx="43.5" cy="52" r="1.8" fill="#FFFFFF" />' +
                    '<circle cx="73.5" cy="52" r="1.8" fill="#FFFFFF" />' +
                    '<circle cx="38" cy="64" r="5.5" fill="#FB7185" opacity="0.5" />' +
                    '<circle cx="82" cy="64" r="5.5" fill="#FB7185" opacity="0.5" />' +
                    '<ellipse cx="60" cy="72" rx="18" ry="10" fill="#FB923C" stroke="#C2410C" stroke-width="3" />' +
                    '<path d="M47 72 Q60 79 73 72" fill="none" stroke="#9A3412" stroke-width="2.8" stroke-linecap="round" />',
                    'svg-animal'
                );
            case 'cow':
                return svgWrap('0 0 120 120',
                    '<path d="M30 33 Q22 20 35 24" fill="#FDE68A" stroke="#78350F" stroke-width="3.5" stroke-linecap="round" />' +
                    '<path d="M90 33 Q98 20 85 24" fill="#FDE68A" stroke="#78350F" stroke-width="3.5" stroke-linecap="round" />' +
                    '<ellipse cx="22" cy="47" rx="11" ry="7" transform="rotate(-22 22 47)" fill="#FFFFFF" stroke="#334155" stroke-width="3.5" />' +
                    '<ellipse cx="98" cy="47" rx="11" ry="7" transform="rotate(22 98 47)" fill="#FFFFFF" stroke="#334155" stroke-width="3.5" />' +
                    '<circle cx="60" cy="60" r="35" fill="#FFFFFF" stroke="#334155" stroke-width="4" />' +
                    '<path d="M34 36 C46 34 50 48 39 54 C31 56 27 44 34 36 Z" fill="#1E293B" />' +
                    '<circle cx="46" cy="52" r="4.8" fill="#1E293B" />' +
                    '<circle cx="74" cy="52" r="4.8" fill="#1E293B" />' +
                    '<ellipse cx="60" cy="77" rx="26" ry="17" fill="#FBCFE8" stroke="#DB2777" stroke-width="3" />' +
                    '<circle cx="50" cy="74" r="3.5" fill="#9D174D" />' +
                    '<circle cx="70" cy="74" r="3.5" fill="#9D174D" />' +
                    '<path d="M51 84 Q60 90 69 84" fill="none" stroke="#9D174D" stroke-width="3" stroke-linecap="round" />',
                    'svg-animal'
                );
            case 'frog':
                return svgWrap('0 0 120 120',
                    '<circle cx="40" cy="36" r="15" fill="#4ADE80" stroke="#15803D" stroke-width="4" />' +
                    '<circle cx="80" cy="36" r="15" fill="#4ADE80" stroke="#15803D" stroke-width="4" />' +
                    '<ellipse cx="60" cy="68" rx="40" ry="31" fill="#4ADE80" stroke="#15803D" stroke-width="4" />' +
                    '<circle cx="40" cy="36" r="8" fill="#FFFFFF" />' +
                    '<circle cx="80" cy="36" r="8" fill="#FFFFFF" />' +
                    '<circle cx="41" cy="36" r="4.2" fill="#1E293B" />' +
                    '<circle cx="79" cy="36" r="4.2" fill="#1E293B" />' +
                    '<circle cx="34" cy="69" r="6" fill="#FB7185" opacity="0.55" />' +
                    '<circle cx="86" cy="69" r="6" fill="#FB7185" opacity="0.55" />' +
                    '<path d="M38 69 Q60 88 82 69" fill="none" stroke="#14532D" stroke-width="4" stroke-linecap="round" />',
                    'svg-animal'
                );
            case 'sheep':
                return svgWrap('0 0 120 120',
                    '<circle cx="60" cy="30" r="18" fill="#F8FAFC" stroke="#94A3B8" stroke-width="3" />' +
                    '<circle cx="37" cy="40" r="16" fill="#F8FAFC" stroke="#94A3B8" stroke-width="3" />' +
                    '<circle cx="83" cy="40" r="16" fill="#F8FAFC" stroke="#94A3B8" stroke-width="3" />' +
                    '<circle cx="29" cy="64" r="16" fill="#F8FAFC" stroke="#94A3B8" stroke-width="3" />' +
                    '<circle cx="91" cy="64" r="16" fill="#F8FAFC" stroke="#94A3B8" stroke-width="3" />' +
                    '<circle cx="44" cy="86" r="16" fill="#F8FAFC" stroke="#94A3B8" stroke-width="3" />' +
                    '<circle cx="76" cy="86" r="16" fill="#F8FAFC" stroke="#94A3B8" stroke-width="3" />' +
                    '<circle cx="60" cy="62" r="30" fill="#F8FAFC" />' +
                    '<ellipse cx="26" cy="56" rx="10" ry="6" transform="rotate(-20 26 56)" fill="#475569" />' +
                    '<ellipse cx="94" cy="56" rx="10" ry="6" transform="rotate(20 94 56)" fill="#475569" />' +
                    '<ellipse cx="60" cy="66" rx="22" ry="20" fill="#334155" />' +
                    '<circle cx="51" cy="60" r="4" fill="#FFFFFF" />' +
                    '<circle cx="69" cy="60" r="4" fill="#FFFFFF" />' +
                    '<circle cx="51" cy="60" r="2" fill="#0F172A" />' +
                    '<circle cx="69" cy="60" r="2" fill="#0F172A" />' +
                    '<path d="M53 74 Q60 79 67 74" fill="none" stroke="#F8FAFC" stroke-width="3" stroke-linecap="round" />',
                    'svg-animal'
                );
            case 'pig':
                return svgWrap('0 0 120 120',
                    '<path d="M28 45 L22 21 L46 31 Z" fill="#F9A8D4" stroke="#DB2777" stroke-width="3.5" stroke-linejoin="round" />' +
                    '<path d="M92 45 L98 21 L74 31 Z" fill="#F9A8D4" stroke="#DB2777" stroke-width="3.5" stroke-linejoin="round" />' +
                    '<circle cx="60" cy="63" r="36" fill="#FBCFE8" stroke="#DB2777" stroke-width="4" />' +
                    '<circle cx="45" cy="53" r="4.8" fill="#1E293B" />' +
                    '<circle cx="75" cy="53" r="4.8" fill="#1E293B" />' +
                    '<ellipse cx="60" cy="69" rx="17" ry="12" fill="#F472B6" stroke="#BE185D" stroke-width="3" />' +
                    '<circle cx="54" cy="69" r="3.2" fill="#831843" />' +
                    '<circle cx="66" cy="69" r="3.2" fill="#831843" />' +
                    '<path d="M51 86 Q60 91 69 86" fill="none" stroke="#9D174D" stroke-width="3" stroke-linecap="round" />',
                    'svg-animal'
                );
            case 'lion':
            default:
                return svgWrap('0 0 120 120',
                    '<circle cx="60" cy="60" r="45" fill="#F97316" stroke="#C2410C" stroke-width="4" stroke-dasharray="16 6" />' +
                    '<circle cx="60" cy="60" r="40" fill="#F97316" />' +
                    '<circle cx="34" cy="34" r="10" fill="#FBBF24" stroke="#C2410C" stroke-width="3" />' +
                    '<circle cx="86" cy="34" r="10" fill="#FBBF24" stroke="#C2410C" stroke-width="3" />' +
                    '<circle cx="60" cy="62" r="29" fill="#FDE047" stroke="#B45309" stroke-width="3.5" />' +
                    '<circle cx="49" cy="56" r="4.5" fill="#1E293B" />' +
                    '<circle cx="71" cy="56" r="4.5" fill="#1E293B" />' +
                    '<polygon points="55,64 65,64 60,70" fill="#9A3412" />' +
                    '<path d="M52 75 Q60 80 68 75" fill="none" stroke="#78350F" stroke-width="3" stroke-linecap="round" />',
                    'svg-animal'
                );
        }
    }

    function createAnimalFriendSvg(friendId) {
        switch (friendId) {
            case 'bone':
                return svgWrap('0 0 80 80',
                    '<circle cx="20" cy="32" r="8" fill="#FEF3C7" stroke="#D97706" stroke-width="3" />' +
                    '<circle cx="20" cy="48" r="8" fill="#FEF3C7" stroke="#D97706" stroke-width="3" />' +
                    '<circle cx="60" cy="32" r="8" fill="#FEF3C7" stroke="#D97706" stroke-width="3" />' +
                    '<circle cx="60" cy="48" r="8" fill="#FEF3C7" stroke="#D97706" stroke-width="3" />' +
                    '<rect x="20" y="33" width="40" height="14" fill="#FEF3C7" stroke="#D97706" stroke-width="3" />'
                );
            case 'yarn':
                return svgWrap('0 0 80 80',
                    '<circle cx="40" cy="40" r="24" fill="#EC4899" stroke="#9D174D" stroke-width="3.5" />' +
                    '<path d="M20 34 Q40 24 60 36 M22 48 Q42 36 58 52 M34 18 Q48 40 36 62" fill="none" stroke="#FBCFE8" stroke-width="3" stroke-linecap="round" />' +
                    '<path d="M58 52 Q70 58 68 68" fill="none" stroke="#EC4899" stroke-width="4" stroke-linecap="round" />'
                );
            case 'crown':
                return svgWrap('0 0 80 80',
                    '<path d="M14 58 L18 26 L34 42 L40 20 L46 42 L62 26 L66 58 Z" fill="#FACC15" stroke="#B45309" stroke-width="3.5" stroke-linejoin="round" />' +
                    '<circle cx="40" cy="46" r="4" fill="#EF4444" />'
                );
            default:
                return svgWrap('0 0 80 80',
                    '<path d="M40 12 L47 30 L66 32 L51 44 L56 64 L40 53 L24 64 L29 44 L14 32 L33 30 Z" fill="#FACC15" stroke="#D97706" stroke-width="3.5" stroke-linejoin="round" />'
                );
        }
    }

    function createLetterPictureSvg(pictureKey) {
        switch (pictureKey) {
            case 'apple':
                return createCountingObjectSvg('apple');
            case 'star':
                return createCountingObjectSvg('star');
            case 'cat':
            case 'dog':
            case 'frog':
            case 'lion':
            case 'pig':
                return createAnimalSvg(pictureKey);
            case 'ball':
                return svgWrap('0 0 120 120',
                    '<circle cx="60" cy="60" r="44" fill="#FF3B4E" stroke="#B91C1C" stroke-width="5" />' +
                    '<path d="M22 44 Q60 62 98 44" fill="none" stroke="#FDE047" stroke-width="9" />' +
                    '<path d="M24 78 Q60 60 96 78" fill="none" stroke="#1D84FF" stroke-width="9" />' +
                    '<circle cx="44" cy="36" r="7" fill="#FFFFFF" opacity="0.5" />',
                    'svg-letter-pic'
                );
            case 'egg':
                return svgWrap('0 0 120 120',
                    '<path d="M60 12 C78 12 92 48 92 72 C92 94 78 106 60 106 C42 106 28 94 28 72 C28 48 42 12 60 12 Z" fill="#FFF7ED" stroke="#D97706" stroke-width="5" />' +
                    cuteFace(4, 4, 0.9),
                    'svg-letter-pic'
                );
            case 'grapes':
                return svgWrap('0 0 120 120',
                    '<path d="M60 30 Q64 16 76 14" fill="none" stroke="#78350F" stroke-width="5" stroke-linecap="round" />' +
                    '<path d="M64 26 Q86 14 88 28 Q76 36 64 26 Z" fill="#22C55E" stroke="#15803D" stroke-width="3" />' +
                    '<circle cx="44" cy="46" r="13" fill="#9353FF" stroke="#5B21B6" stroke-width="3.5" />' +
                    '<circle cx="68" cy="44" r="13" fill="#A855F7" stroke="#5B21B6" stroke-width="3.5" />' +
                    '<circle cx="56" cy="66" r="13" fill="#8B5CF6" stroke="#5B21B6" stroke-width="3.5" />' +
                    '<circle cx="78" cy="64" r="12" fill="#9353FF" stroke="#5B21B6" stroke-width="3.5" />' +
                    '<circle cx="48" cy="84" r="12" fill="#A855F7" stroke="#5B21B6" stroke-width="3.5" />' +
                    '<circle cx="68" cy="84" r="12" fill="#9353FF" stroke="#5B21B6" stroke-width="3.5" />' +
                    '<circle cx="58" cy="100" r="11" fill="#8B5CF6" stroke="#5B21B6" stroke-width="3.5" />',
                    'svg-letter-pic'
                );
            case 'heart':
                return svgWrap('0 0 120 120',
                    '<path d="M60 102 C60 102 14 73 14 43 C14 26 27 15 42 15 C51 15 57 20 60 27 C63 20 69 15 78 15 C93 15 106 26 106 43 C106 73 60 102 60 102 Z" fill="#EC4899" stroke="#BE185D" stroke-width="5" stroke-linejoin="round" />' +
                    cuteFace(2, 2, 0.85),
                    'svg-letter-pic'
                );
            case 'kite':
                return svgWrap('0 0 120 120',
                    '<path d="M60 10 L96 48 L60 86 L24 48 Z" fill="#FF7A1A" stroke="#C2410C" stroke-width="4" stroke-linejoin="round" />' +
                    '<path d="M60 10 L60 86 M24 48 L96 48" stroke="#9A3412" stroke-width="3" />' +
                    '<path d="M60 48 L60 10 L96 48 Z" fill="#FFC914" opacity="0.75" />' +
                    '<path d="M60 86 Q52 96 60 104 Q68 112 62 118" fill="none" stroke="#334155" stroke-width="3.5" stroke-linecap="round" />' +
                    '<path d="M56 94 L66 92 M54 106 L65 104" stroke="#EF4444" stroke-width="4" stroke-linecap="round" />',
                    'svg-letter-pic'
                );
            case 'moon':
                return svgWrap('0 0 120 120',
                    '<path d="M78 12 C52 22 36 42 36 64 C36 88 54 104 76 108 C58 118 30 106 18 80 C6 54 20 24 48 12 C60 7 70 8 78 12 Z" fill="#FACC15" stroke="#D97706" stroke-width="4.5" stroke-linejoin="round" />' +
                    '<circle cx="92" cy="30" r="4" fill="#38BDF8" />' +
                    '<circle cx="102" cy="52" r="3" fill="#38BDF8" />' +
                    '<circle cx="90" cy="74" r="3.5" fill="#38BDF8" />' +
                    cuteFace(0, 0, 0.7),
                    'svg-letter-pic'
                );
            case 'orange':
                return svgWrap('0 0 120 120',
                    '<path d="M60 30 Q62 16 72 14" fill="none" stroke="#78350F" stroke-width="5" stroke-linecap="round" />' +
                    '<path d="M62 26 Q82 12 86 26 Q74 36 62 26 Z" fill="#22C55E" stroke="#15803D" stroke-width="3" />' +
                    '<circle cx="60" cy="68" r="38" fill="#FF7A1A" stroke="#C2410C" stroke-width="4.5" />' +
                    '<circle cx="46" cy="54" r="6" fill="#FFFFFF" opacity="0.45" />' +
                    cuteFace(6, 6, 0.9),
                    'svg-letter-pic'
                );
            case 'tree':
                return svgWrap('0 0 120 120',
                    '<rect x="52" y="74" width="16" height="34" rx="6" fill="#92400E" stroke="#78350F" stroke-width="4" />' +
                    '<circle cx="60" cy="44" r="32" fill="#22C55E" stroke="#15803D" stroke-width="4.5" />' +
                    '<circle cx="36" cy="62" r="16" fill="#22C55E" stroke="#15803D" stroke-width="4" />' +
                    '<circle cx="84" cy="62" r="16" fill="#22C55E" stroke="#15803D" stroke-width="4" />' +
                    '<circle cx="48" cy="38" r="4" fill="#EF4444" />' +
                    '<circle cx="72" cy="48" r="4" fill="#EF4444" />' +
                    '<circle cx="58" cy="62" r="4" fill="#EF4444" />',
                    'svg-letter-pic'
                );
            case 'umbrella':
                return svgWrap('0 0 120 120',
                    '<path d="M14 58 C14 30 36 14 60 14 C84 14 106 30 106 58 C94 50 86 52 78 58 C70 51 50 51 42 58 C34 52 26 50 14 58 Z" fill="#1D84FF" stroke="#1E3A8A" stroke-width="4.5" stroke-linejoin="round" />' +
                    '<path d="M60 14 L60 56 M36 24 L44 56 M84 24 L76 56" stroke="#1E40AF" stroke-width="3" />' +
                    '<path d="M60 56 L60 96 Q60 108 72 106" fill="none" stroke="#334155" stroke-width="6" stroke-linecap="round" />' +
                    '<circle cx="60" cy="12" r="6" fill="#EF4444" stroke="#991B1B" stroke-width="3" />',
                    'svg-letter-pic'
                );
            default:
                return createCountingObjectSvg('apple');
        }
    }

    function createSortObjectSvg(pictureKey) {
        switch (pictureKey) {
            case 'apple':
                return createCountingObjectSvg('apple');
            case 'frog':
                return createAnimalSvg('frog');
            case 'grapes':
            case 'orange':
                return createLetterPictureSvg(pictureKey);
            case 'car':
                return svgWrap('0 0 120 120',
                    '<path d="M24 78 L32 56 Q34 48 44 48 L76 48 Q86 48 90 58 L98 78 Z" fill="#1D84FF" stroke="#0E5BC0" stroke-width="5" stroke-linejoin="round" />' +
                    '<rect x="14" y="74" width="92" height="18" rx="9" fill="#1D84FF" stroke="#0E5BC0" stroke-width="5" />' +
                    '<path d="M44 48 L52 34 L68 34 L76 48" fill="#BFDBFE" stroke="#0E5BC0" stroke-width="4" stroke-linejoin="round" />' +
                    '<circle cx="38" cy="94" r="12" fill="#1E293B" stroke="#0F172A" stroke-width="3" />' +
                    '<circle cx="82" cy="94" r="12" fill="#1E293B" stroke="#0F172A" stroke-width="3" />' +
                    '<circle cx="38" cy="94" r="5" fill="#E2E8F0" />' +
                    '<circle cx="82" cy="94" r="5" fill="#E2E8F0" />' +
                    '<circle cx="22" cy="82" r="4" fill="#FDE047" />' +
                    '<circle cx="98" cy="82" r="4" fill="#FDE047" />',
                    'svg-sort-object'
                );
            case 'banana':
                return svgWrap('0 0 120 120',
                    '<path d="M28 26 Q34 74 76 88 Q96 94 104 84 Q106 76 96 74 Q58 64 44 30 Q40 20 28 26 Z" fill="#FFC914" stroke="#B45309" stroke-width="5" stroke-linejoin="round" />' +
                    '<path d="M38 36 Q52 68 82 80" fill="none" stroke="#FDE68A" stroke-width="6" stroke-linecap="round" />' +
                    '<rect x="24" y="14" width="10" height="16" rx="4" fill="#92400E" />',
                    'svg-sort-object'
                );
            default:
                return createCountingObjectSvg('apple');
        }
    }

    function createBucketSvg(colour) {
        return svgWrap('0 0 120 120',
            '<path d="M22 30 L98 30 L88 102 Q86 110 78 110 L42 110 Q34 110 32 102 Z" fill="' + colour.hex + '" stroke="' + colour.darkHex + '" stroke-width="5" stroke-linejoin="round" />' +
            '<ellipse cx="60" cy="30" rx="38" ry="10" fill="' + colour.darkHex + '" />' +
            '<ellipse cx="60" cy="29" rx="28" ry="6.5" fill="#FFFFFF" opacity="0.35" />' +
            '<path d="M40 52 L44 98 M60 52 L60 100 M80 52 L76 98" stroke="#FFFFFF" stroke-width="4" opacity="0.35" stroke-linecap="round" />' +
            '<path d="M52 74 Q60 66 68 74" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.8" />',
            'svg-bucket'
        );
    }

    function createCalendarPictureSvg(pictureKey) {
        switch (pictureKey) {
            case 'moon':
                return createLetterPictureSvg('moon');
            case 'tree':
                return createLetterPictureSvg('tree');
            case 'umbrella':
                return createLetterPictureSvg('umbrella');
            case 'star':
                return createCountingObjectSvg('star');
            case 'rain':
                return svgWrap('0 0 120 120',
                    '<path d="M24 58 C16 58 12 46 20 40 C24 28 38 22 50 26 C58 16 76 16 86 26 C100 28 106 42 100 54 C104 66 96 76 84 76 L38 76 C28 76 22 68 24 58 Z" fill="#7DD3FC" stroke="#0284C7" stroke-width="4.5" stroke-linejoin="round" />' +
                    '<path d="M38 86 L34 100 M58 88 L54 104 M78 86 L74 100 M94 84 L90 98" stroke="#0284C7" stroke-width="5" stroke-linecap="round" />' +
                    '<circle cx="48" cy="48" r="3.5" fill="#0C4A6E" /><circle cx="72" cy="48" r="3.5" fill="#0C4A6E" />' +
                    '<path d="M52 60 Q60 66 68 60" fill="none" stroke="#0C4A6E" stroke-width="3.5" stroke-linecap="round" />',
                    'svg-calendar-pic'
                );
            case 'flower':
            case 'blossom':
                return svgWrap('0 0 120 120',
                    '<circle cx="60" cy="34" r="17" fill="#F9A8D4" stroke="#DB2777" stroke-width="4" />' +
                    '<circle cx="38" cy="52" r="17" fill="#FBCFE8" stroke="#DB2777" stroke-width="4" />' +
                    '<circle cx="82" cy="52" r="17" fill="#FBCFE8" stroke="#DB2777" stroke-width="4" />' +
                    '<circle cx="46" cy="74" r="16" fill="#F9A8D4" stroke="#DB2777" stroke-width="4" />' +
                    '<circle cx="74" cy="74" r="16" fill="#FBCFE8" stroke="#DB2777" stroke-width="4" />' +
                    '<circle cx="60" cy="56" r="13" fill="#FDE047" stroke="#D97706" stroke-width="4" />' +
                    '<path d="M60 90 L60 106 M60 98 Q48 96 44 88 M60 100 Q72 98 76 90" fill="none" stroke="#15803D" stroke-width="5" stroke-linecap="round" />',
                    'svg-calendar-pic'
                );
            case 'sun':
                return svgWrap('0 0 120 120',
                    '<g stroke="#D97706" stroke-width="6" stroke-linecap="round">' +
                    '<line x1="60" y1="10" x2="60" y2="24" /><line x1="60" y1="96" x2="60" y2="110" />' +
                    '<line x1="10" y1="60" x2="24" y2="60" /><line x1="96" y1="60" x2="110" y2="60" />' +
                    '<line x1="25" y1="25" x2="35" y2="35" /><line x1="85" y1="85" x2="95" y2="95" />' +
                    '<line x1="95" y1="25" x2="85" y2="35" /><line x1="35" y1="85" x2="25" y2="95" /></g>' +
                    '<circle cx="60" cy="60" r="30" fill="#FDE047" stroke="#D97706" stroke-width="5" />' +
                    cuteFace(0, 0, 0.9),
                    'svg-calendar-pic'
                );
            case 'waves':
                return svgWrap('0 0 120 120',
                    '<circle cx="78" cy="30" r="13" fill="#FDE047" stroke="#D97706" stroke-width="4" />' +
                    '<path d="M12 56 Q27 44 42 56 T72 56 T102 56 T118 56" fill="none" stroke="#0284C7" stroke-width="7" stroke-linecap="round" />' +
                    '<path d="M12 78 Q27 66 42 78 T72 78 T102 78 T116 78" fill="none" stroke="#38BDF8" stroke-width="7" stroke-linecap="round" />' +
                    '<path d="M12 100 Q27 88 42 100 T72 100 T102 100" fill="none" stroke="#0284C7" stroke-width="7" stroke-linecap="round" />',
                    'svg-calendar-pic'
                );
            case 'snowflake':
                return svgWrap('0 0 120 120',
                    '<g stroke="#0284C7" stroke-width="6" stroke-linecap="round">' +
                    '<line x1="60" y1="12" x2="60" y2="108" /><line x1="18" y1="36" x2="102" y2="84" /><line x1="102" y1="36" x2="18" y2="84" /></g>' +
                    '<g stroke="#38BDF8" stroke-width="5" stroke-linecap="round" fill="none">' +
                    '<path d="M60 12 L48 26 M60 12 L72 26 M60 108 L48 94 M60 108 L72 94" />' +
                    '<path d="M18 36 L34 36 M18 36 L24 50 M102 84 L86 84 M102 84 L96 70" />' +
                    '<path d="M102 36 L86 36 M102 36 L96 50 M18 84 L34 84 M18 84 L24 70" /></g>' +
                    '<circle cx="60" cy="60" r="10" fill="#E0F2FE" stroke="#0284C7" stroke-width="4" />',
                    'svg-calendar-pic'
                );
            case 'snowman':
                return svgWrap('0 0 120 120',
                    '<circle cx="60" cy="86" r="26" fill="#F8FAFC" stroke="#94A3B8" stroke-width="4.5" />' +
                    '<circle cx="60" cy="50" r="20" fill="#F8FAFC" stroke="#94A3B8" stroke-width="4.5" />' +
                    '<circle cx="53" cy="47" r="3" fill="#1E293B" /><circle cx="67" cy="47" r="3" fill="#1E293B" />' +
                    '<polygon points="60,52 74,56 60,60" fill="#FB923C" />' +
                    '<path d="M52 62 Q60 68 68 62" fill="none" stroke="#334155" stroke-width="3" stroke-linecap="round" />' +
                    '<rect x="44" y="22" width="32" height="10" rx="4" fill="#EF4444" stroke="#991B1B" stroke-width="3" />' +
                    '<rect x="48" y="10" width="24" height="14" rx="4" fill="#EF4444" stroke="#991B1B" stroke-width="3" />' +
                    '<circle cx="53" cy="84" r="3.5" fill="#1E293B" /><circle cx="67" cy="84" r="3.5" fill="#1E293B" /><circle cx="60" cy="94" r="3.5" fill="#1E293B" />',
                    'svg-calendar-pic'
                );
            case 'leaf':
                return svgWrap('0 0 120 120',
                    '<path d="M92 24 C60 26 28 44 26 78 C25 94 36 102 52 100 C84 96 102 62 92 24 Z" fill="#FB923C" stroke="#C2410C" stroke-width="5" stroke-linejoin="round" />' +
                    '<path d="M34 94 C50 70 68 50 88 32" fill="none" stroke="#9A3412" stroke-width="4.5" stroke-linecap="round" />' +
                    '<path d="M52 78 L68 78 M62 64 L78 64 M44 88 L58 88" stroke="#9A3412" stroke-width="4" stroke-linecap="round" />',
                    'svg-calendar-pic'
                );
            case 'acorn':
                return svgWrap('0 0 120 120',
                    '<path d="M34 52 C34 82 48 100 60 106 C72 100 86 82 86 52 Z" fill="#D97706" stroke="#92400E" stroke-width="5" stroke-linejoin="round" />' +
                    '<path d="M28 52 C28 34 42 24 60 24 C78 24 92 34 92 52 Z" fill="#92400E" stroke="#78350F" stroke-width="5" stroke-linejoin="round" />' +
                    '<path d="M60 24 Q64 12 76 10" fill="none" stroke="#78350F" stroke-width="6" stroke-linecap="round" />' +
                    '<ellipse cx="48" cy="72" rx="6" ry="12" transform="rotate(-14 48 72)" fill="#FFFFFF" opacity="0.35" />',
                    'svg-calendar-pic'
                );
            default:
                return createLetterPictureSvg('moon');
        }
    }

    function createShapeSvg(shape, options) {
        const opts = options || {};
        const builder = SHAPE_PATHS[shape.id] || SHAPE_PATHS.circle;
        const inner = builder()
            .replace('/>', ' fill="' + shape.hex + '" stroke="' + shape.darkHex + '" stroke-width="4.5" />');
        const face = opts.withFace ? cuteFace(shape.id === 'triangle' ? 12 : 2, shape.id === 'triangle' ? 10 : 2, 0.85) : '';
        return svgWrap('0 0 120 120', inner + face, 'svg-shape');
    }

    function createShapeHoleSvg(shape, filled) {
        const builder = SHAPE_PATHS[shape.id] || SHAPE_PATHS.circle;
        if (filled) {
            return createShapeSvg(shape, { withFace: true });
        }
        const ghost = builder().replace(
            '/>',
            ' fill="rgba(30, 41, 59, 0.12)" stroke="#475569" stroke-width="4.5" stroke-dasharray="10 7" />'
        );
        return svgWrap('0 0 120 120', ghost, 'svg-shape-hole');
    }

    function createHomeCardArt(gameId) {
        switch (gameId) {
            case 'colours':
                return svgWrap('0 0 140 110',
                    '<circle cx="40" cy="46" r="24" fill="#FF3B4E" stroke="#C81E31" stroke-width="3.5" />' +
                    '<circle cx="72" cy="36" r="24" fill="#FFC914" stroke="#C99600" stroke-width="3.5" />' +
                    '<circle cx="100" cy="52" r="24" fill="#1D84FF" stroke="#0E5BC0" stroke-width="3.5" />' +
                    '<circle cx="68" cy="72" r="23" fill="#22C55E" stroke="#158D42" stroke-width="3.5" />' +
                    '<circle cx="62" cy="67" r="3" fill="#1E293B" />' +
                    '<circle cx="74" cy="67" r="3" fill="#1E293B" />' +
                    '<path d="M63 75 Q68 80 73 75" fill="none" stroke="#1E293B" stroke-width="2.8" stroke-linecap="round" />'
                );
            case 'counting':
                return svgWrap('0 0 140 110',
                    '<g transform="translate(8,10) scale(0.45)"><path d="M60 32 C42 26 22 38 22 63 C22 88 40 106 54 103 C58 102 62 102 66 103 C80 106 98 88 98 63 C98 38 78 26 60 32 Z" fill="#FF3B4E" stroke="#B91C1C" stroke-width="6"/><path d="M62 24 Q82 10 86 24 Q74 34 62 24 Z" fill="#22C55E"/></g>' +
                    '<g transform="translate(45,4) scale(0.45)"><path d="M60 32 C42 26 22 38 22 63 C22 88 40 106 54 103 C58 102 62 102 66 103 C80 106 98 88 98 63 C98 38 78 26 60 32 Z" fill="#FF3B4E" stroke="#B91C1C" stroke-width="6"/><path d="M62 24 Q82 10 86 24 Q74 34 62 24 Z" fill="#22C55E"/></g>' +
                    '<g transform="translate(82,10) scale(0.45)"><path d="M60 32 C42 26 22 38 22 63 C22 88 40 106 54 103 C58 102 62 102 66 103 C80 106 98 88 98 63 C98 38 78 26 60 32 Z" fill="#FF3B4E" stroke="#B91C1C" stroke-width="6"/><path d="M62 24 Q82 10 86 24 Q74 34 62 24 Z" fill="#22C55E"/></g>' +
                    '<circle cx="34" cy="86" r="13" fill="#FACC15" stroke="#D97706" stroke-width="3" />' +
                    '<circle cx="70" cy="86" r="13" fill="#38BDF8" stroke="#0284C7" stroke-width="3" />' +
                    '<circle cx="106" cy="86" r="13" fill="#4ADE80" stroke="#16A34A" stroke-width="3" />' +
                    '<text x="34" y="91" text-anchor="middle" font-size="14" font-weight="800" fill="#1E293B">1</text>' +
                    '<text x="70" y="91" text-anchor="middle" font-size="14" font-weight="800" fill="#1E293B">2</text>' +
                    '<text x="106" y="91" text-anchor="middle" font-size="14" font-weight="800" fill="#1E293B">3</text>'
                );
            case 'animals':
                return svgWrap('0 0 140 110',
                    '<ellipse cx="26" cy="58" rx="10" ry="20" transform="rotate(14 26 58)" fill="#92400E" />' +
                    '<ellipse cx="76" cy="58" rx="10" ry="20" transform="rotate(-14 76 58)" fill="#92400E" />' +
                    '<circle cx="51" cy="60" r="27" fill="#F59E0B" stroke="#78350F" stroke-width="3.5" />' +
                    '<ellipse cx="51" cy="69" rx="15" ry="11" fill="#FDE68A" />' +
                    '<circle cx="41" cy="54" r="3.8" fill="#1E293B" />' +
                    '<circle cx="61" cy="54" r="3.8" fill="#1E293B" />' +
                    '<ellipse cx="51" cy="64" rx="5.5" ry="4" fill="#1E293B" />' +
                    '<circle cx="98" cy="48" r="22" fill="#4ADE80" stroke="#15803D" stroke-width="3.5" />' +
                    '<circle cx="88" cy="31" r="8" fill="#4ADE80" stroke="#15803D" stroke-width="3" />' +
                    '<circle cx="108" cy="31" r="8" fill="#4ADE80" stroke="#15803D" stroke-width="3" />' +
                    '<circle cx="88" cy="31" r="4" fill="#FFFFFF" />' +
                    '<circle cx="108" cy="31" r="4" fill="#FFFFFF" />' +
                    '<circle cx="88" cy="31" r="2.2" fill="#1E293B" />' +
                    '<circle cx="108" cy="31" r="2.2" fill="#1E293B" />' +
                    '<path d="M87 52 Q98 61 109 52" fill="none" stroke="#14532D" stroke-width="3" stroke-linecap="round" />' +
                    '<path d="M116 20 Q124 28 116 36 M124 14 Q135 28 124 42" fill="none" stroke="#10B981" stroke-width="3.5" stroke-linecap="round" />'
                );
            case 'shapes':
                return svgWrap('0 0 140 110',
                    '<circle cx="38" cy="38" r="22" fill="#FF4D6D" stroke="#C9184A" stroke-width="3.5" />' +
                    '<rect x="74" y="16" width="42" height="42" rx="9" fill="#2196F3" stroke="#1565C0" stroke-width="3.5" />' +
                    '<path d="M40 56 L66 100 L14 100 Z" fill="#22C55E" stroke="#15803D" stroke-width="3.5" stroke-linejoin="round" />' +
                    '<path d="M97 52 L104 70 L124 71 L108 83 L113 102 L97 91 L81 102 L86 83 L70 71 L90 70 Z" fill="#FFB703" stroke="#D97706" stroke-width="3.5" stroke-linejoin="round" />'
                );
            case 'letters':
                return svgWrap('0 0 140 110',
                    '<text x="32" y="80" text-anchor="middle" font-size="74" font-weight="900" fill="#DB2777">A</text>' +
                    '<text x="78" y="66" text-anchor="middle" font-size="46" font-weight="900" fill="#9333EA">b</text>' +
                    '<text x="114" y="86" text-anchor="middle" font-size="34" font-weight="900" fill="#EA580C">c</text>'
                );
            case 'patterns':
                return svgWrap('0 0 140 110',
                    '<circle cx="24" cy="40" r="16" fill="#FF3B4E" stroke="#C81E31" stroke-width="3.5" />' +
                    '<rect x="48" y="24" width="32" height="32" rx="8" fill="#1D84FF" stroke="#0E5BC0" stroke-width="3.5" />' +
                    '<circle cx="96" cy="40" r="16" fill="#FF3B4E" stroke="#C81E31" stroke-width="3.5" />' +
                    '<rect x="112" y="24" width="24" height="32" rx="8" fill="#FFFFFF" stroke="#475569" stroke-width="3.5" stroke-dasharray="7 5" />' +
                    '<path d="M30 66 L52 100 L8 100 Z" fill="#22C55E" stroke="#15803D" stroke-width="3.5" stroke-linejoin="round" />' +
                    '<path d="M62 62 L80 78 L62 94 L44 78 Z" fill="#FFC914" stroke="#C99600" stroke-width="3.5" stroke-linejoin="round" />' +
                    '<path d="M96 62 L114 78 L96 94 L78 78 Z" fill="#FFC914" stroke="#C99600" stroke-width="3.5" stroke-linejoin="round" />'
                );
            case 'oddone':
                return svgWrap('0 0 140 110',
                    '<circle cx="30" cy="48" r="20" fill="#FF4D6D" stroke="#C9184A" stroke-width="3.5" />' +
                    '<circle cx="72" cy="48" r="20" fill="#FF4D6D" stroke="#C9184A" stroke-width="3.5" />' +
                    '<rect x="92" y="28" width="40" height="40" rx="9" fill="#2196F3" stroke="#1565C0" stroke-width="3.5" />' +
                    '<path d="M70 74 L92 100 L48 100 Z" fill="#22C55E" stroke="#15803D" stroke-width="3.5" stroke-linejoin="round" />' +
                    '<text x="114" y="100" text-anchor="middle" font-size="34" font-weight="900" fill="#475569">?</text>'
                );
            case 'calendar':
                return svgWrap('0 0 140 110',
                    '<rect x="14" y="34" width="112" height="58" rx="12" fill="#FFFFFF" stroke="#EA580C" stroke-width="4" />' +
                    '<rect x="14" y="34" width="112" height="18" rx="9" fill="#FB923C" />' +
                    '<circle cx="38" cy="28" r="7" fill="#EF4444" stroke="#991B1B" stroke-width="3" />' +
                    '<circle cx="102" cy="28" r="7" fill="#EF4444" stroke="#991B1B" stroke-width="3" />' +
                    '<text x="70" y="82" text-anchor="middle" font-size="30" font-weight="900" fill="#EA580C">★</text>' +
                    '<circle cx="30" cy="68" r="4" fill="#1D84FF" /><circle cx="46" cy="68" r="4" fill="#22C55E" />' +
                    '<circle cx="94" cy="68" r="4" fill="#9353FF" /><circle cx="110" cy="68" r="4" fill="#FFC914" />'
                );
            default:
                return svgWrap('0 0 140 110',
                    '<circle cx="38" cy="38" r="22" fill="#FF4D6D" stroke="#C9184A" stroke-width="3.5" />' +
                    '<rect x="74" y="16" width="42" height="42" rx="9" fill="#2196F3" stroke="#1565C0" stroke-width="3.5" />'
                );
        }
    }

    function createIconSvg(name) {
        switch (name) {
            case 'home':
                return svgWrap('0 0 48 48',
                    '<path d="M8 23 L24 9 L40 23" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />' +
                    '<path d="M13 21 V38 H35 V21" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round" />' +
                    '<rect x="20" y="27" width="8" height="11" rx="2" fill="#0284C7" />'
                );
            case 'sound-on':
                return svgWrap('0 0 48 48',
                    '<path d="M10 19 H17 L27 11 V37 L17 29 H10 Z" fill="#1E293B" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round" />' +
                    '<path d="M32 18 Q37 24 32 30" fill="none" stroke="#1E293B" stroke-width="3.5" stroke-linecap="round" />' +
                    '<path d="M37 13 Q45 24 37 35" fill="none" stroke="#1E293B" stroke-width="3.5" stroke-linecap="round" />'
                );
            case 'sound-off':
                return svgWrap('0 0 48 48',
                    '<path d="M10 19 H17 L27 11 V37 L17 29 H10 Z" fill="#64748B" stroke="#64748B" stroke-width="2.5" stroke-linejoin="round" />' +
                    '<path d="M33 18 L42 29 M42 18 L33 29" fill="none" stroke="#EF4444" stroke-width="4" stroke-linecap="round" />'
                );
            case 'star':
                return svgWrap('0 0 48 48',
                    '<path d="M24 5 L29.5 16.5 L42 18 L33 27 L35 39.5 L24 33.5 L13 39.5 L15 27 L6 18 L18.5 16.5 Z" stroke-width="3" stroke-linejoin="round" />'
                );
            case 'speaker':
                return svgWrap('0 0 48 48',
                    '<circle cx="24" cy="24" r="22" fill="#E0F2FE" stroke="#38BDF8" stroke-width="2.5" />' +
                    '<path d="M12 20 H18 L26 13 V35 L18 28 H12 Z" fill="#0284C7" />' +
                    '<path d="M31 19 Q35 24 31 29" fill="none" stroke="#0284C7" stroke-width="3" stroke-linecap="round" />' +
                    '<path d="M35 14 Q41 24 35 34" fill="none" stroke="#0284C7" stroke-width="3" stroke-linecap="round" />'
                );
            case 'arrow-down':
                return svgWrap('0 0 48 48',
                    '<path d="M24 8 V34 M13 24 L24 36 L35 24" fill="none" stroke="#F59E0B" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />'
                );
            case 'pointer':
            default:
                return svgWrap('0 0 48 48',
                    '<path d="M24 6 L24 27 M24 27 C24 21 30 21 30 27 L30 28 C30 23 36 23 36 28 L36 30 C36 26 41 26 41 31 L41 35 C41 42 35 46 27 46 L21 46 C15 46 11 40 11 33 L11 26 C11 21 17 21 17 26 V10 C17 6 24 6 24 10 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="3" stroke-linejoin="round" />'
                );
        }
    }

    global.VisualFactory = Object.freeze({
        createMascotSvg: createMascotSvg,
        createColourSplatSvg: createColourSplatSvg,
        createCountingObjectSvg: createCountingObjectSvg,
        createAnimalSvg: createAnimalSvg,
        createAnimalFriendSvg: createAnimalFriendSvg,
        createShapeSvg: createShapeSvg,
        createShapeHoleSvg: createShapeHoleSvg,
        createLetterPictureSvg: createLetterPictureSvg,
        createSortObjectSvg: createSortObjectSvg,
        createBucketSvg: createBucketSvg,
        createCalendarPictureSvg: createCalendarPictureSvg,
        createHomeCardArt: createHomeCardArt,
        createIconSvg: createIconSvg
    });
})(window);
