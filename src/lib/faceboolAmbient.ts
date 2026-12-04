export interface AmbientComment {
  id: string;
  author: string;
  avatarInitials: string;
  avatarBg: string;
  text: string;
  timeAgo: string;
}

export interface AmbientPost {
  id: string;
  author: string;
  avatarInitials: string;
  avatarBg: string;
  location: string;
  timeAgo: string;
  privacy: 'Public' | 'Friends';
  caption: string;
  imageUrl: string | null;
  likes: number;
  shares: number;
  comments: AmbientComment[];
}

export interface AutoCommentStep {
  delayMs: number;
  author: string;
  avatarInitials: string;
  text: string;
  likeIncrement: number;
}

export const PAOLO_AUTO_COMMENTS: AutoCommentStep[] = [
  {
    delayMs: 2200,
    author: 'Tita Marites Santos',
    avatarInitials: 'MS',
    text: 'Congrats nak!! Proud of you!! Ingat lagi sa biyahe pauwi ❤️',
    likeIncrement: 5,
  },
  {
    delayMs: 5200,
    author: 'Joshua Mendoza',
    avatarInitials: 'JM',
    text: 'Ayown!! Big time IT intern na sa PRION Inc. haha libre kape mamaya bro!',
    likeIncrement: 8,
  },
  {
    delayMs: 8800,
    author: 'Elena Santos',
    avatarInitials: 'ES',
    text: 'So proud of you anak! Kumain ka ng lunch on time ha 🙏',
    likeIncrement: 9,
  },
  {
    delayMs: 12800,
    author: 'Bea Cruz',
    avatarInitials: 'BC',
    text: 'Congrats Pao! Deserve mo yan, good luck on your first week! 🔥',
    likeIncrement: 7,
  },
  {
    delayMs: 16800,
    author: 'Carlo Reyes',
    avatarInitials: 'CR',
    text: 'Solid setup at PRION! Galingan mo dyan pare 💻',
    likeIncrement: 11,
  },
];

export const AMBIENT_FEED_POSTS: AmbientPost[] = [
  {
    id: 'amb_1',
    author: 'Kyla Ramirez',
    avatarInitials: 'KR',
    avatarBg: 'bg-rose-600',
    location: 'BGC, Taguig',
    timeAgo: '14m',
    privacy: 'Public',
    caption: 'Iced Spanish latte bago sumabak sa 3-hour sprint review 😅☕ surviving purely on caffeine today!',
    imageUrl: '/src/assets/images/fb_iced_coffee_1796410679629.jpg',
    likes: 47,
    shares: 3,
    comments: [
      {
        id: 'amb_1_c1',
        author: 'Trisha Lim',
        avatarInitials: 'TL',
        avatarBg: 'bg-violet-600',
        text: 'Saan yan sis? Mukhang masarap yung foam!',
        timeAgo: '9m',
      },
      {
        id: 'amb_1_c2',
        author: 'Kyla Ramirez',
        avatarInitials: 'KR',
        avatarBg: 'bg-rose-600',
        text: 'Sa may High Street South lang, tara bukas!',
        timeAgo: '6m',
      },
    ],
  },
  {
    id: 'amb_2',
    author: 'Manila Commute Watch',
    avatarInitials: 'MC',
    avatarBg: 'bg-amber-600',
    location: 'EDSA Southbound',
    timeAgo: '26m',
    privacy: 'Public',
    caption: 'Traffic advisory: Heavy build-up along EDSA Guadalupe to Buendia southbound as of 5:40 PM. Leave early or take MRT if heading to Makati.',
    imageUrl: '/src/assets/images/fb_manila_traffic_1796410679775.jpg',
    likes: 184,
    shares: 62,
    comments: [
      {
        id: 'amb_2_c1',
        author: 'Renz Bautista',
        avatarInitials: 'RB',
        avatarBg: 'bg-teal-600',
        text: '1 hour na kami dito sa Ortigas flyover grabe 😭',
        timeAgo: '18m',
      },
      {
        id: 'amb_2_c2',
        author: 'Jolo Navarro',
        avatarInitials: 'JN',
        avatarBg: 'bg-indigo-600',
        text: 'Good thing nag-MRT na lang ako today.',
        timeAgo: '12m',
      },
    ],
  },
  {
    id: 'amb_3',
    author: 'Migs Villanueva',
    avatarInitials: 'MV',
    avatarBg: 'bg-emerald-600',
    location: 'Makati Ave',
    timeAgo: '41m',
    privacy: 'Public',
    caption: 'Reward after fixing production bugs all week 🍜🔥 Nothing beats hot tonkotsu ramen on a rainy Friday.',
    imageUrl: '/src/assets/images/fb_ramen_dinner_1796410680993.jpg',
    likes: 93,
    shares: 5,
    comments: [
      {
        id: 'amb_3_c1',
        author: 'Danica Ocampo',
        avatarInitials: 'DO',
        avatarBg: 'bg-pink-600',
        text: 'Nakakagutom naman!! Extra chashu ba yan? 😍',
        timeAgo: '30m',
      },
      {
        id: 'amb_3_c2',
        author: 'Migs Villanueva',
        avatarInitials: 'MV',
        avatarBg: 'bg-emerald-600',
        text: 'Always extra chashu + tamago hahaha',
        timeAgo: '24m',
      },
    ],
  },
  {
    id: 'amb_4',
    author: 'Renz Bautista',
    avatarInitials: 'RB',
    avatarBg: 'bg-teal-600',
    location: 'Quezon City',
    timeAgo: '1h',
    privacy: 'Public',
    caption: 'Finally cleaned up my cable management and upgraded the mechanical keyboard. Ready for late-night coding sessions.',
    imageUrl: '/src/assets/images/fb_desk_setup_1796410682158.jpg',
    likes: 128,
    shares: 11,
    comments: [
      {
        id: 'amb_4_c1',
        author: 'TechPH Daily',
        avatarInitials: 'TD',
        avatarBg: 'bg-slate-700',
        text: 'Super clean desk lighting! What keycaps are those?',
        timeAgo: '45m',
      },
    ],
  },
  {
    id: 'amb_5',
    author: 'Trisha Lim',
    avatarInitials: 'TL',
    avatarBg: 'bg-violet-600',
    location: 'Ortigas Center',
    timeAgo: '2h',
    privacy: 'Public',
    caption: 'Umulan na naman bigla right when uwian starts 🌧️ Keep dry everyone, bring umbrellas!',
    imageUrl: '/src/assets/images/fb_rainy_street_1796410682173.jpg',
    likes: 76,
    shares: 8,
    comments: [
      {
        id: 'amb_5_c1',
        author: 'Bea Sarmiento',
        avatarInitials: 'BS',
        avatarBg: 'bg-cyan-700',
        text: 'Ingat pauwi Trish! Lakas ng ulan dito sa Shaw.',
        timeAgo: '1h',
      },
    ],
  },
  {
    id: 'amb_6',
    author: 'TechPH Daily',
    avatarInitials: 'TD',
    avatarBg: 'bg-slate-700',
    location: 'Metro Manila',
    timeAgo: '3h',
    privacy: 'Public',
    caption: 'Mga boss, anong marerecommend niyong mechanical keyboard under ₱2.5k na tahimik pang-office? Yung hindi nakakahiya sa katabi sa desk 😅⌨️',
    imageUrl: null,
    likes: 88,
    shares: 6,
    comments: [
      {
        id: 'amb_6_c1',
        author: 'Jolo Navarro',
        avatarInitials: 'JN',
        avatarBg: 'bg-indigo-600',
        text: 'Try mo yung silent tactile switches sa Lazada, sobrang tahimik pero maganda pa rin pindutin.',
        timeAgo: '2h',
      },
    ],
  },
  {
    id: 'amb_7',
    author: 'Danica Ocampo',
    avatarInitials: 'DO',
    avatarBg: 'bg-pink-600',
    location: 'Mandaluyong',
    timeAgo: '4h',
    privacy: 'Public',
    caption: 'Looking for affordable coworking cafe near Greenfield with fast fiber Wi-Fi and power outlets. Drop your recos below pls! 👇',
    imageUrl: null,
    likes: 34,
    shares: 2,
    comments: [
      {
        id: 'amb_7_c1',
        author: 'Kyla Ramirez',
        avatarInitials: 'KR',
        avatarBg: 'bg-rose-600',
        text: 'Try mo yung bagong coffee shop sa Sheridan, tahimik dun sa umaga.',
        timeAgo: '3h',
      },
    ],
  },
  {
    id: 'amb_8',
    author: 'Jolo Navarro',
    avatarInitials: 'JN',
    avatarBg: 'bg-indigo-600',
    location: 'Alabang, Muntinlupa',
    timeAgo: '5h',
    privacy: 'Public',
    caption: 'Weekend basketball run tomorrow 7AM sharp! Need 2 more players, PM na lang para ma-lock ang court slot 🏀',
    imageUrl: null,
    likes: 29,
    shares: 1,
    comments: [],
  },
  {
    id: 'amb_9',
    author: 'Bea Sarmiento',
    avatarInitials: 'BS',
    avatarBg: 'bg-cyan-700',
    location: 'Pasig City',
    timeAgo: '6h',
    privacy: 'Public',
    caption: 'Finally finished all quarterly audit slides before 5PM. Deserve ng milk tea at mahabang tulog tonight ✨',
    imageUrl: null,
    likes: 61,
    shares: 0,
    comments: [
      {
        id: 'amb_9_c1',
        author: 'Migs Villanueva',
        avatarInitials: 'MV',
        avatarBg: 'bg-emerald-600',
        text: 'Sana all tapos na nang maaga!',
        timeAgo: '5h',
      },
    ],
  },
];
