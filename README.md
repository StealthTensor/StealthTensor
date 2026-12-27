<!-- Built by scripts/build.mjs from profile.config.json. Edit those, not this file. -->
<p><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/header-dark.svg?v=51a88831"><img src="./profile/header-light.svg?v=51a88831" width="100%" align="top" alt="Trinai (@StealthTensor). cs @ SRM. mostly into AI, deep learning, reverse engineering, and breaking things until they work. now: researching where ML interatomic potentials break in simulation. 3,507 contributions since Aug 2025."></picture><a href="https://github.com/docling-project/docling/pull/3187"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/upstream-1-dark.svg?v=65f1632a"><img src="./profile/upstream-1-light.svg?v=65f1632a" width="50%" align="top" alt="Merged into docling: TikZ drawings in the LaTeX reader"></picture></a><a href="https://github.com/deepset-ai/haystack-core-integrations/pull/3057"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/upstream-2-dark.svg?v=d56f5f70"><img src="./profile/upstream-2-light.svg?v=d56f5f70" width="50%" align="top" alt="Merged into haystack integrations: Mime types in the LibreOffice converter"></picture></a><a href="https://github.com/StealthTensor/vertex-demo"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/card-1-dark.svg?v=c88445fc"><img src="./profile/card-1-light.svg?v=c88445fc" width="50%" align="top" alt="Vertex: One app for SRM timetable, attendance and marks. 1,100+ users."></picture></a><a href="https://github.com/StealthTensor/legal-ai-demo"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/card-2-dark.svg?v=399302d5"><img src="./profile/card-2-light.svg?v=399302d5" width="50%" align="top" alt="legal-ai: Drafts Indian legal arguments and checks every citation against the judgment."></picture></a><a href="https://github.com/StealthTensor/glimpse"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/card-3-dark.svg?v=34858e8e"><img src="./profile/card-3-light.svg?v=34858e8e" width="50%" align="top" alt="glimpse: Face unlock for Linux: sudo and the lock screen, all on-device."></picture></a><a href="https://github.com/StealthTensor/Vitals"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/card-4-dark.svg?v=8ce0b452"><img src="./profile/card-4-light.svg?v=8ce0b452" width="50%" align="top" alt="Vitals: A notch for your laptop's vitals. Plug in and it becomes the battery."></picture></a><a href="https://github.com/StealthTensor/ORACLE"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/more-1-dark.svg?v=d924d910"><img src="./profile/more-1-light.svg?v=d924d910" width="100%" align="top" alt="ORACLE: Names a face out of 2,301, or says it doesn't know"></picture></a><a href="https://github.com/StealthTensor/primer"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/more-2-dark.svg?v=68d93b77"><img src="./profile/more-2-light.svg?v=68d93b77" width="100%" align="top" alt="primer: Turns a big repo or a pile of papers into something you can study"></picture></a><a href="https://github.com/StealthTensor/Lily"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/more-3-dark.svg?v=90622440"><img src="./profile/more-3-light.svg?v=90622440" width="100%" align="top" alt="Lily: Voice assistant that tracks screen time and guards your focus"></picture></a><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/activity-dark.svg?v=3c8e9839"><img src="./profile/activity-light.svg?v=3c8e9839" width="50%" align="top" alt="Contributions in the last 30 days and the latest public push"></picture><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/languages-dark.svg?v=38d72ecb"><img src="./profile/languages-light.svg?v=38d72ecb" width="50%" align="top" alt="Languages across public repositories"></picture><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/bytes-dark.svg?v=5d0e42b4"><img src="./profile/bytes-light.svg?v=5d0e42b4" width="100%" align="top" alt="Sixty-four encoded bytes, also listed as text below"></picture></p>

<details>
<summary>those bytes say something</summary>

```asm
panel:
    db 0x5a, 0x23, 0x08, 0x01, 0xa1, 0xfc, 0xfe, 0xc9, 0xd1, 0xe2, 0xbb, 0xb4, 0x8c, 0xd6, 0x62, 0x63
    db 0x70, 0x04, 0x17, 0x30, 0x39, 0x3f, 0x1f, 0x5f, 0xf6, 0xb2, 0xf2, 0xd5, 0x99, 0xad, 0xba, 0x8e
    db 0x89, 0xda, 0x68, 0x72, 0x01, 0x5e, 0x5e, 0x3a, 0x26, 0x0d, 0x01, 0x52, 0xa9, 0xfa, 0xc6, 0xc4
    db 0x9a, 0xb9, 0xf7, 0x86, 0x84, 0x97, 0x67, 0x7c, 0x05, 0x46, 0x57, 0x25, 0x37, 0x01, 0x00, 0xae

decode:                         ; rsi = panel, rdi = 63 bytes of room
    lodsb                       ; the lit byte
    mov     bl, al
    mov     ecx, 63
.next:
    lodsb
    xor     al, bl
    stosb
    add     bl, 0x0d            ; so guessing one key won't do
    loop    .next
    ret
```

</details>
