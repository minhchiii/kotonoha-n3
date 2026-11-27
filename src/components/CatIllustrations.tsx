import React from 'react';
import { CAT_COLLECTION } from '../data/topics';

export const CatLogo: React.FC<{
  onClick?: () => void;
  furColor?: string;
  accentColor?: string;
  size?: number;
}> = ({ onClick, furColor = '#D2DEEB', accentColor = '#EA6B82', size = 44 }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Meow! Về trang chủ"
      className="group relative inline-flex items-center justify-center rounded-full p-1 transition-transform hover:scale-110 active:scale-95 cursor-pointer"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Ears */}
        <path
          d="M14 28L16 11L29 20Z"
          fill={furColor}
          stroke="#3B3135"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M50 28L48 11L35 20Z"
          fill={furColor}
          stroke="#3B3135"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M18 24L19 15L26 20Z" fill={accentColor} opacity="0.7" />
        <path d="M46 24L45 15L38 20Z" fill={accentColor} opacity="0.7" />
        {/* Head */}
        <ellipse
          cx="32"
          cy="36"
          rx="21"
          ry="17"
          fill={furColor}
          stroke="#3B3135"
          strokeWidth="2.5"
        />
        {/* Forehead stripes */}
        <path d="M29 20V25M32 19V26M35 20V25" stroke="#3B3135" strokeWidth="2" strokeLinecap="round" />
        {/* Eyes */}
        <circle cx="24" cy="35" r="2.6" fill="#3B3135" />
        <circle cx="40" cy="35" r="2.6" fill="#3B3135" />
        <circle cx="23.2" cy="34.1" r="0.9" fill="#FFFFFF" />
        <circle cx="39.2" cy="34.1" r="0.9" fill="#FFFFFF" />
        {/* Blush */}
        <ellipse cx="18.5" cy="40" rx="3.2" ry="1.8" fill={accentColor} opacity="0.45" />
        <ellipse cx="45.5" cy="40" rx="3.2" ry="1.8" fill={accentColor} opacity="0.45" />
        {/* Nose & Mouth */}
        <path
          d="M30.5 38.5H33.5L32 40.5Z"
          fill={accentColor}
        />
        <path
          d="M28 42.5C29.5 44 31.2 43.5 32 41.5C32.8 43.5 34.5 44 36 42.5"
          stroke="#3B3135"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Whiskers */}
        <path d="M9 36L15 37M8 40L15 40" stroke="#3B3135" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M55 36L49 37M56 40L49 40" stroke="#3B3135" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </button>
  );
};

export const MiniCatAvatar: React.FC<{ catId: string; size?: number }> = ({ catId, size = 48 }) => {
  const cat = CAT_COLLECTION.find((c) => c.id === catId) ?? CAT_COLLECTION[0];
  return <CatLogo furColor={cat.furColor} accentColor={cat.accentColor} size={size} />;
};

/**
 * Hand-drawn pastel cat gang peeking from the bottom border — directly inspired by the studio reference image!
 */
export const CatBorderBand: React.FC<{ excited?: boolean; onCatClick?: () => void }> = ({
  excited = false,
  onCatClick,
}) => {
  return (
    <div
      onClick={onCatClick}
      className="w-full overflow-hidden select-none cursor-pointer pt-2"
      title="Nhấn để nghe tiếng mèo cổ vũ!"
    >
      <svg
        viewBox="0 0 920 128"
        className="w-full h-auto block"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Floating little hearts */}
        <g className={excited ? 'animate-cat-hop' : ''}>
          <path
            d="M192 26C192 21 198 18 202 22C206 18 212 21 212 26C212 33 202 39 202 39C202 39 192 33 192 26Z"
            fill="#EA6B82"
            stroke="#3B3135"
            strokeWidth="2"
          />
          <path
            d="M555 24C555 19 561 16 565 20C569 16 575 19 575 24C575 31 565 37 565 37C565 37 555 31 555 24Z"
            fill="#EA6B82"
            stroke="#3B3135"
            strokeWidth="2"
          />
          {excited && (
            <path
              d="M366 16C366 12 371 9 375 13C379 9 384 12 384 16C384 22 375 27 375 27C375 27 366 22 366 16Z"
              fill="#FF859D"
              stroke="#3B3135"
              strokeWidth="2"
            />
          )}
        </g>

        {/* Cat 1: Blue-grey tabby on far left */}
        <g className={excited ? 'animate-cat-hop' : ''} style={{ animationDelay: '0.05s' }}>
          <path d="M58 128V74C58 58 68 48 80 44L78 24L98 37C105 35 115 35 122 37L142 24L140 44C152 48 162 58 162 74V128Z" fill="#B9CEE3" stroke="#3B3135" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M104 37V46M110 36V48M116 37V46" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="94" cy="68" r="3" fill="#3B3135" />
          <circle cx="126" cy="68" r="3" fill="#3B3135" />
          <path d="M104 75C107 78 110 76 110 73C110 76 113 78 116 75" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M46 70L66 72M46 77L66 77" stroke="#3B3135" strokeWidth="2" strokeLinecap="round" />
          <path d="M154 72L172 70M154 77L172 77" stroke="#3B3135" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* Cat 2: Sakura pink winking cat */}
        <g className={excited ? 'animate-cat-hop' : ''} style={{ animationDelay: '0.12s' }}>
          <path d="M148 128V86C148 70 158 60 172 56L170 40L188 51C194 50 204 50 210 51L228 40L226 56C240 60 250 70 250 86V128Z" fill="#F9C6D0" stroke="#3B3135" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M180 82L188 85L180 88" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="216" cy="84" r="2.8" fill="#3B3135" />
          <ellipse cx="174" cy="92" rx="4" ry="2.2" fill="#EA6B82" opacity="0.55" />
          <ellipse cx="224" cy="92" rx="4" ry="2.2" fill="#EA6B82" opacity="0.55" />
          <path d="M194 91C197 94 199 92 199 89C199 92 201 94 204 91" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
        </g>

        {/* Cat 3: Butter yellow happy squinting cat */}
        <g className={excited ? 'animate-cat-hop' : ''} style={{ animationDelay: '0.18s' }}>
          <path d="M240 128V70C240 54 252 43 266 40L264 20L284 34C292 32 302 32 310 34L330 20L328 40C342 43 354 54 354 70V128Z" fill="#F7DC94" stroke="#3B3135" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M274 66L282 70L274 73" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M318 66L310 70L318 73" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M291 77C294 80 297 78 297 75C297 78 300 80 303 77" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M232 68L248 70M346 70L362 68" stroke="#3B3135" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* Cat 4: White & Pink Calico in center */}
        <g className={excited ? 'animate-cat-hop' : ''} style={{ animationDelay: '0.24s' }}>
          <path d="M342 128V84C342 66 355 56 372 52L370 34L390 47C398 45 410 45 418 47L438 34L436 52C453 56 466 66 466 84V128Z" fill="#FFF8F4" stroke="#3B3135" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M372 52L370 34L390 47C383 51 377 53 372 52Z" fill="#F5B6C3" stroke="#3B3135" strokeWidth="2" />
          <ellipse cx="438" cy="108" rx="18" ry="14" fill="#F5B6C3" opacity="0.7" />
          <circle cx="386" cy="79" r="3" fill="#3B3135" />
          <circle cx="422" cy="79" r="3" fill="#3B3135" />
          <ellipse cx="377" cy="86" rx="4" ry="2.2" fill="#EA6B82" opacity="0.5" />
          <ellipse cx="431" cy="86" rx="4" ry="2.2" fill="#EA6B82" opacity="0.5" />
          <path d="M398 85C401 88 404 86 404 83C404 86 407 88 410 85" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
        </g>

        {/* Cat 5: Tall blue-grey center-right */}
        <g className={excited ? 'animate-cat-hop' : ''} style={{ animationDelay: '0.1s' }}>
          <path d="M454 128V66C454 48 468 38 486 34L484 14L506 29C514 27 526 27 534 29L556 14L554 34C572 38 586 48 586 66V128Z" fill="#BACFE5" stroke="#3B3135" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M512 29V40M520 28V42M528 29V40" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="502" cy="64" r="3.2" fill="#3B3135" />
          <circle cx="538" cy="64" r="3.2" fill="#3B3135" />
          <path d="M514 72C517 75 520 73 520 70C520 73 523 75 526 72" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
        </g>

        {/* Cat 6: Warm yellow smiling cat */}
        <g className={excited ? 'animate-cat-hop' : ''} style={{ animationDelay: '0.2s' }}>
          <path d="M578 128V78C578 62 590 52 604 49L602 31L620 43C628 41 638 41 646 43L664 31L662 49C676 52 688 62 688 78V128Z" fill="#F6DC93" stroke="#3B3135" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M610 73C613 70 617 70 620 73" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M646 73C649 70 653 70 656 73" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M627 81C630 84 633 82 633 79C633 82 636 84 639 81" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
        </g>

        {/* Cat 7: White/Cream with yarn ball & grumpy-cute blue cat */}
        <g className={excited ? 'animate-cat-hop' : ''} style={{ animationDelay: '0.15s' }}>
          <path d="M674 128V84C674 68 686 58 700 54L698 37L716 48C723 46 733 46 740 48L758 37L756 54C770 58 782 68 782 84V128Z" fill="#FFF8F4" stroke="#3B3135" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="712" cy="80" r="2.8" fill="#3B3135" />
          <circle cx="744" cy="80" r="2.8" fill="#3B3135" />
          <ellipse cx="704" cy="87" rx="4" ry="2.2" fill="#EA6B82" opacity="0.5" />
          <ellipse cx="752" cy="87" rx="4" ry="2.2" fill="#EA6B82" opacity="0.5" />
          <path d="M722 86C725 89 728 87 728 84C728 87 731 89 734 86" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
        </g>

        <g className={excited ? 'animate-cat-hop' : ''} style={{ animationDelay: '0.28s' }}>
          <path d="M768 128V86C768 70 779 60 793 57L791 40L809 51C816 49 826 49 833 51L851 40L849 57C863 60 874 70 874 86V128Z" fill="#B5CCE2" stroke="#3B3135" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Yarn ball on head */}
          <circle cx="808" cy="40" r="13" fill="#E8DDE0" stroke="#3B3135" strokeWidth="2.2" />
          <path d="M798 37C804 33 812 33 818 39M799 44C806 47 814 45 818 40" stroke="#3B3135" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M803 82L811 85M839 82L831 85" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M816 91C819 93 823 93 826 91" stroke="#3B3135" strokeWidth="2.2" strokeLinecap="round" />
          {/* Tail */}
          <path d="M874 114C890 110 894 94 888 86" stroke="#3B3135" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
};
