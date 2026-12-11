// Generate Tailwind's input for the web build.
await Bun.write(
  new URL('../.tailwind/input.css', import.meta.url),
  `@layer theme, utilities;
@import 'tailwindcss/theme.css' layer(theme);
@layer utilities {
  @tailwind utilities source(none);
}
@source '../app';

@custom-variant max-1200 (@media (max-width: 1200px));
@custom-variant max-1050 (@media (max-width: 1050px));
@custom-variant max-950 (@media (max-width: 950px));
@custom-variant max-800 (@media (max-width: 800px));
@custom-variant max-730 (@media (max-width: 730px));
@custom-variant max-700 (@media (max-width: 700px));
@custom-variant max-620 (@media (max-width: 620px));
@custom-variant max-480 (@media (max-width: 480px));
@custom-variant max-440 (@media (max-width: 440px));
@custom-variant max-359 (@media (max-width: 359px));

@theme {
  --animate-panel-enter: panel-enter 220ms cubic-bezier(0.2, 0.75, 0.3, 1) both;

  --animate-panel-exit: panel-exit 170ms ease-in both;

  --animate-overlay-enter: overlay-enter 220ms ease-out both;

  --animate-overlay-exit: overlay-exit 170ms ease-in both;

  @keyframes panel-enter {
    from {
      translate: var(--panel-offset-x, 0) var(--panel-offset-y, 0);
      opacity: var(--panel-start-opacity, 1);
    }
    to {
      translate: 0 0;
      opacity: 1;
    }
  }

  @keyframes panel-exit {
    from {
      translate: 0 0;
      opacity: 1;
    }
    to {
      translate: var(--panel-offset-x, 0) var(--panel-offset-y, 0);
      opacity: var(--panel-start-opacity, 1);
    }
  }

  @keyframes overlay-enter {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes overlay-exit {
    from {
      opacity: 1;
    }
    to {
      opacity: 0;
    }
  }

  --animate-stack-preview-in: stack-preview-in 240ms ease-out;

  @keyframes stack-preview-in {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  --animate-skeleton-pulse: skeleton-pulse 1.7s ease-in-out infinite;

  @keyframes skeleton-pulse {
    50% {
      opacity: 0.48;
    }
  }

  --animate-pick-progress: pick-progress linear both;

  @keyframes pick-progress {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
  }
}

@property --tint {
  syntax: '<color>';
  inherits: true;
  initial-value: #76aaff;
}
`
)
