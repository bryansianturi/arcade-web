<!--
  "Arcade" drawn from the cartridge: every letter has its cut corners, and the E is
  the three ridges of the finger grip.
-->
<script lang="ts"></script>

<svg viewBox="0 0 530 100" role="img" aria-label="Arcade">
  <g fill="currentColor" fill-rule="evenodd">
    <!-- A -->
    <path d="M0 100V8L8 0H54L80 26V100H56V72H24V100ZM24 24V50H56V34L46 24Z" />
    <!-- R -->
    <path
      transform="translate(90)"
      d="M0 100V8L8 0H56L80 24V46L68 58L82 100H56L45 66H24V100ZM24 22V44H56V30L48 22Z"
    />
    <!-- C -->
    <path transform="translate(180)" d="M0 92V8L8 0H54L80 26V34H56L46 24H24V76H80V92L72 100H8Z" />
    <!-- A -->
    <path
      transform="translate(270)"
      d="M0 100V8L8 0H54L80 26V100H56V72H24V100ZM24 24V50H56V34L46 24Z"
    />
    <!-- D -->
    <path transform="translate(360)" d="M0 100V0H52L80 28V82L62 100ZM24 24V76H50L56 70V40L40 24Z" />
    <!-- E -->
    <path
      transform="translate(450)"
      d="M0 8L8 0H62L80 18V22H0ZM0 39H70V61H0ZM0 78H80V92L72 100H8L0 92Z"
    />
  </g>
</svg>

<style>
  svg {
    display: block;
    width: auto;
    height: 32px;
  }

  /* Room for the header's keys beside it on a phone. */
  @media (max-width: 480px) {
    svg {
      height: 20px;
    }
  }
</style>
