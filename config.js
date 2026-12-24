window.BIRTHDAY_CONFIG = {
  // PIN SHA-256 hash (edit di assets/pin/pin.js)
  pinHash: "03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4",

  // Profil penerima (override lewat assets/nama.js)
  recipient: {
    name: "Daisy",
    fullName: "Daisy Astoria",
    birthDateLabel: "11 November",
    yearLabel: "2026",
    from: "Seseorang yang selalu mendoakanmu",
  },

  // Kosongkan src untuk memakai fallback Web Audio
  audio: {
    trackA: {
      src: "assets/music/song1.mp3",
      title: "Untuk Hari Lahirmu",
    },
    trackB: {
      src: "assets/music/song2.mp3",
      title: "Harapan Baru",
    },
    fallbackSynth: true,
    volume: 0.45,
  },

  intro: {
    pinEyebrow: "KHUSUS UNTUKMU",
    pinPrompt: "Masukkan 4 digit kode rahasia",
    pinHint: "",
    pinError: "Kode belum cocok, coba lagi.",
    darkGreeting: "Happy birthday, sweetheart!",
    darkNote: "kinda dark in here, huh babe?",
    darkSub: "give that cord a little pull to light the room up.",
    darkAgainNote: "kinda dark in here, huh babe?",
    darkAgainSub: "give that cord a little pull to light the room up.",
    litGreeting: "Yay, thank you for turning the lights on!",
    litHeadline: "much better now that I can see you.",
    litSub: "I made a little something for you.",
    litButtonLabel: "Click here, babe",
  },

  vinyl: {
    eyebrow: "",
    headline: "",
    songLine: "(It's your song today, baby)",
    nextButtonLabel: "Mau lanjut? Klik ini ya",
    idleHint: "",
    playingSub: "(It's your song today, baby)",
  },

  // Galeri: 2-5 foto (assets/img/) + 1 video opsional (assets/video/vid1.mp4)
  media: [
    {
      type: "image",
      src: "assets/img/img1.jpg",
      alt: "Meja kayu dengan dua cangkir kopi dan lilin menyala",
      caption: "Obrolan sore yang tidak pernah terburu-buru.",
    },
    {
      type: "image",
      src: "assets/img/img2.jpg",
      alt: "Vas keramik dengan bunga putih di dekat jendela",
      caption: "Cahaya pagi dan hari-hari yang tenang.",
    },
    {
      type: "image",
      src: "assets/img/img3.jpg",
      alt: "Kue ulang tahun minimalis di atas piring keramik",
      caption: "Satu hari khusus untuk merayakan kehadiranmu.",
    },
    {
      type: "image",
      src: "assets/img/img4.jpg",
      alt: "Bayangan dedaunan lembut di dinding hangat",
      caption: "Semoga langkahmu ke depan selalu terasa ringan.",
    },
    {
      type: "video",
      enabled: false,
      src: "assets/video/vid1.mp4",
      poster: "assets/img/img1.jpg",
      caption: "Potongan video singkat yang selalu ingin diulang.",
    },
  ],

  cake: {
    idlePrompt: "Nyalakan lilin nya dulu, arahkan ke lilin supaya lilin nya nyala lalu kamu make a wish",
    lightingPrompt: "Arahkan api korek ke setiap sumbu lilin, atau ketuk lilin langsung.",
    wishDurationSeconds: 10,
    wishHeadline: "Pejamkan mata, simpan satu harapan.",
    wishSub: "Ambil napas pelan, tidak perlu terburu-buru.",
    blowHeadline: "Sekarang, tiup lilinnya.",
    blowSub: "Tahan tombol di bawah, atau aktifkan mikrofon lalu tiup ke layar.",
  },

  peak: {
    eyebrow: "",
    wishPrefix: "Harapan dibuat pukul",
    wishSuffix: "Jangan bilang siapa-siapa.",
  },

  // Override lembar surat lewat assets/surat/surat.js
  letter: {
    title: "Untukmu",
    date: "11 November 2026",
    cards: [
      {
        heading: "Hari ini",
        body: "Di antara hari-hari lain yang berjalan cepat, hari ini layak dirayakan sedikit lebih pelan.",
      },
      {
        heading: "Terima kasih",
        body: "Terima kasih sudah bertahan sejauh ini, bahkan di hari-hari ketika semuanya terasa lebih berat dari biasanya.",
      },
      {
        heading: "Tidak perlu terburu-buru",
        body: "Kamu tidak harus langsung menjadi apa pun atau mengejar semua hal sekaligus. Langkah kecilmu tetap berarti.",
      },
      {
        heading: "Semoga selalu hangat",
        body: "Semoga di usia yang baru ini kamu selalu dikelilingi hal-hal sederhana yang membuatmu merasa pulang—kopi yang pas, obrolan yang jujur, dan tidur yang nyenyak.",
      },
      {
        heading: "Selamat ulang tahun",
        body: "Semoga semua harapan baik yang baru saja kamu simpan menemukan jalannya satu per satu. Selamat merayakan dirimu sendiri hari ini.",
      },
    ],
  },

  ending: {
    note: "Thankyou udah rayain bareng aku. Anyway satu lilin kecil tetap menyala untukmu, ya",
  },
};
