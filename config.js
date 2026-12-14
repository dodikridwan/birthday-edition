window.BIRTHDAY_CONFIG = {
  // PIN default 4 digit — untuk mengubah PIN dengan cepat, edit file: assets/pin/pin.js
  pin: "1234",

  // Identitas penerima & pengirim (untuk mengubah cepat, edit file: assets/nama.js)
  recipient: {
    name: "Daisy",
    fullName: "Daisy Astoria",
    birthDateLabel: "11 November",
    yearLabel: "2026",
    from: "Seseorang yang selalu mendoakanmu",
  },

  // Sistem 2 Lagu (taruh file di folder assets/music/):
  // - trackA: diputar saat Vinyl menyala (Babak 3–5) lalu memudar hening saat Make a Wish.
  // - trackB: mulai mengalun perlahan setelah lilin ditiup (Babak 6–8).
  // Nama file acuan: "assets/music/song1.mp3" & "assets/music/song2.mp3"
  // Jika src dibiarkan kosong (""), dua komposisi tenang bawaan (Web Audio) otomatis aktif.
  audio: {
    trackA: {
      // Contoh: "assets/music/song1.mp3"
      src: "",
      title: "Untuk Hari Lahirmu",
    },
    trackB: {
      // Contoh: "assets/music/song2.mp3"
      src: "",
      title: "Harapan Baru",
    },
    fallbackSynth: true,
    volume: 0.45,
  },

  // Teks Babak 1 (PIN) & Babak 2 (Lampu)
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

  // Teks Babak 3 (Vinyl Player)
  vinyl: {
    eyebrow: "",
    headline: "",
    songLine: "(It's your song today, baby)",
    nextButtonLabel: "Mau lanjut? Klik ini ya",
    idleHint: "",
    playingSub: "(It's your song today, baby)",
  },

  // Babak 4: Galeri Proyektor (minimum 2 foto, maksimum 5 foto + 1 video opsional)
  // Folder foto: assets/img/ (img1.jpg, img2.jpg, dst.)
  // Folder video: assets/video/ (vid1.mp4)
  // Edit `caption` pada setiap foto maupun video untuk mengubah keterangannya.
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
      // Ubah enabled menjadi true setelah kamu menaruh file video di assets/video/vid1.mp4
      enabled: false,
      src: "assets/video/vid1.mp4",
      poster: "assets/img/img1.jpg",
      caption: "Potongan video singkat yang selalu ingin diulang.",
    },
  ],

  // Babak 5: Ritual Kue, Korek & 5 Lilin
  cake: {
    idlePrompt: "Nyalakan lilin nya dulu, arahkan ke lilin supaya lilin nya nyala lalu kamu make a wish",
    lightingPrompt: "Arahkan api korek ke setiap sumbu lilin, atau ketuk lilin langsung.",
    wishDurationSeconds: 10,
    wishHeadline: "Pejamkan mata, simpan satu harapan.",
    wishSub: "Ambil napas pelan, tidak perlu terburu-buru.",
    blowHeadline: "Sekarang, tiup lilinnya.",
    blowSub: "Tahan tombol di bawah, atau aktifkan mikrofon lalu tiup ke layar.",
  },

  // Babak 6: Momen Puncak
  peak: {
    eyebrow: "",
    wishPrefix: "Harapan dibuat pukul",
    wishSuffix: "Jangan bilang siapa-siapa.",
  },

  // Babak 7: Tumpukan Kartu Surat (bisa dibalik satu per satu & disimpan sebagai gambar PNG)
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

  // Babak 8: Penutup
  ending: {
    note: "Thankyou udah rayain bareng aku. Anyway satu cahaya kecil tetap menyala untukmu, ya",
  },
};
