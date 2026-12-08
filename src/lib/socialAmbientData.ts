import igBgcSunsetImg from '../assets/images/ig_bgc_sunset_1796702638653.jpg';
import igMatchaPastryImg from '../assets/images/ig_matcha_pastry_1796702637635.jpg';
import igStreetFilmImg from '../assets/images/ig_street_film_1796702639617.jpg';
import ttDeskVlogImg from '../assets/images/tt_desk_vlog_1796702638620.jpg';
import ttStreetfoodNightImg from '../assets/images/tt_streetfood_night_1796702640124.jpg';
import xnetServerRackImg from '../assets/images/xnet_server_rack_1796702640238.jpg';
import type { AmbientComment } from './faceboolAmbient';

export interface XNetAmbientPost {
  id: string;
  author: string;
  handle: string;
  verified?: boolean;
  avatarInitials: string;
  avatarBg: string;
  timeAgo: string;
  caption: string;
  imageUrl: string | null;
  likes: number;
  reposts: number;
  views: string;
  comments: AmbientComment[];
}

export interface InstagroundStory {
  id: string;
  handle: string;
  initials: string;
  avatarBg: string;
  ringSeen?: boolean;
}

export interface InstagroundAmbientPost {
  id: string;
  author: string;
  handle: string;
  avatarInitials: string;
  avatarBg: string;
  location: string;
  timeAgo: string;
  caption: string;
  imageUrl: string;
  likes: number;
  comments: AmbientComment[];
}

export interface TikTalkAmbientPost {
  id: string;
  author: string;
  handle: string;
  avatarInitials: string;
  avatarBg: string;
  timeAgo: string;
  caption: string;
  hashtags: string[];
  audioTrack: string;
  duration: string;
  imageUrl: string | null;
  gradientBg: string;
  likes: number;
  shares: number;
  bookmarks: number;
  comments: AmbientComment[];
}

export const XNET_TRENDING_TOPICS = [
  { category: 'Technology · Trending', topic: '#ManilaTechWeek', posts: '18.4K posts' },
  { category: 'Business · Philippines', topic: 'BGC Fiber Outage', posts: '6,920 posts' },
  { category: 'Cybersecurity', topic: 'Zero-Day Patch Tuesday', posts: '12.1K posts' },
  { category: 'Commute · Metro Manila', topic: 'MRT-3 Express', posts: '9,410 posts' },
];

export const XNET_AMBIENT_POSTS: XNetAmbientPost[] = [
  {
    id: 'xnet_amb_1',
    author: 'Manila InfoSec Wire',
    handle: 'mnl_infosec',
    verified: true,
    avatarInitials: 'MI',
    avatarBg: 'bg-sky-600',
    timeAgo: '11m',
    caption:
      'Reminder to every IT intern & sysadmin in Makati/BGC: stop reusing your personal Gooble password on corporate SSO portals. Credential stuffing logs spiked 42% this quarter.',
    imageUrl: xnetServerRackImg,
    likes: 412,
    reposts: 129,
    views: '14.2K',
    comments: [
      {
        id: 'x1_c1',
        author: 'dev_nico',
        avatarInitials: 'DN',
        avatarBg: 'bg-emerald-600',
        text: 'Hardware keys + password manager should be day-one onboarding honestly.',
        timeAgo: '7m',
      },
      {
        id: 'x1_c2',
        author: 'sam_ops',
        avatarInitials: 'SO',
        avatarBg: 'bg-amber-600',
        text: 'Still shocked how many offices skip mandatory 2FA.',
        timeAgo: '4m',
      },
    ],
  },
  {
    id: 'xnet_amb_2',
    author: 'Nico Alcantara',
    handle: 'nico_builds',
    avatarInitials: 'NA',
    avatarBg: 'bg-indigo-600',
    timeAgo: '28m',
    caption:
      'Deployed a "quick 5-minute hotfix" at 4:55 PM on a Friday and now my terminal is judging me in red text. Send prayers and iced americano.',
    imageUrl: null,
    likes: 289,
    reposts: 54,
    views: '8.7K',
    comments: [
      {
        id: 'x2_c1',
        author: 'paula_qa',
        avatarInitials: 'PQ',
        avatarBg: 'bg-rose-600',
        text: 'Rule #1 of prod: never deploy after 3 PM on a Friday bro 😭',
        timeAgo: '19m',
      },
    ],
  },
  {
    id: 'xnet_amb_3',
    author: 'PH Cloud Status',
    handle: 'phcloudstatus',
    verified: true,
    avatarInitials: 'PC',
    avatarBg: 'bg-zinc-700',
    timeAgo: '1h',
    caption:
      'Subsea cable rerouting completed across Luzon IXP nodes. Latency to Singapore & Tokyo edge regions back to 34ms average.',
    imageUrl: null,
    likes: 164,
    reposts: 41,
    views: '11.3K',
    comments: [],
  },
  {
    id: 'xnet_amb_4',
    author: 'Clarise Tan',
    handle: 'clarisetan_ux',
    avatarInitials: 'CT',
    avatarBg: 'bg-violet-600',
    timeAgo: '2h',
    caption:
      'Unpopular opinion: half of corporate "urgent" emails could have been a two-line Slack message and zero people needed to be CC’d.',
    imageUrl: null,
    likes: 632,
    reposts: 198,
    views: '27.9K',
    comments: [
      {
        id: 'x4_c1',
        author: 'mark_pm',
        avatarInitials: 'MP',
        avatarBg: 'bg-teal-600',
        text: 'Especially the ones with "[URGENT]" in all caps at 8:01 AM.',
        timeAgo: '1h',
      },
    ],
  },
];

export const INSTAGROUND_STORIES: InstagroundStory[] = [
  { id: 'st_1', handle: 'camille.v', initials: 'CV', avatarBg: 'bg-rose-500' },
  { id: 'st_2', handle: 'enzo.film', initials: 'EF', avatarBg: 'bg-amber-600' },
  { id: 'st_3', handle: 'mika.eats', initials: 'ME', avatarBg: 'bg-emerald-600' },
  { id: 'st_4', handle: 'bgc.daily', initials: 'BD', avatarBg: 'bg-indigo-600' },
  { id: 'st_5', handle: 'pat.studio', initials: 'PS', avatarBg: 'bg-violet-600', ringSeen: true },
  { id: 'st_6', handle: 'raf.run', initials: 'RR', avatarBg: 'bg-sky-600', ringSeen: true },
];

export const INSTAGROUND_AMBIENT_POSTS: InstagroundAmbientPost[] = [
  {
    id: 'ig_amb_1',
    author: 'Camille Vergara',
    handle: 'camille.v',
    avatarInitials: 'CV',
    avatarBg: 'bg-rose-500',
    location: 'High Street South, BGC',
    timeAgo: '19m',
    caption:
      'Golden hour hits different from the 18th floor rooftop after wrapping the Q2 deck 🌇✨ #bgcsunset #afterwork',
    imageUrl: igBgcSunsetImg,
    likes: 318,
    comments: [
      {
        id: 'ig1_c1',
        author: 'mika.eats',
        avatarInitials: 'ME',
        avatarBg: 'bg-emerald-600',
        text: 'Grabe yung sky today!! Save me a seat next Friday 🥂',
        timeAgo: '12m',
      },
      {
        id: 'ig1_c2',
        author: 'enzo.film',
        avatarInitials: 'EF',
        avatarBg: 'bg-amber-600',
        text: 'Colors on this frame are unreal 🔥',
        timeAgo: '6m',
      },
    ],
  },
  {
    id: 'ig_amb_2',
    author: 'Mikaela Sy',
    handle: 'mika.eats',
    avatarInitials: 'ME',
    avatarBg: 'bg-emerald-600',
    location: 'Salcedo Village, Makati',
    timeAgo: '1h',
    caption:
      'Ceremonial oat matcha + warm almond croissant before standup 🍵🥐 Found my new favorite quiet morning spot in Salcedo.',
    imageUrl: igMatchaPastryImg,
    likes: 542,
    comments: [
      {
        id: 'ig2_c1',
        author: 'pat.studio',
        avatarInitials: 'PS',
        avatarBg: 'bg-violet-600',
        text: 'Drop the cafe pin pls!! Need that croissant immediately 😍',
        timeAgo: '41m',
      },
    ],
  },
  {
    id: 'ig_amb_3',
    author: 'Enzo Morales',
    handle: 'enzo.film',
    avatarInitials: 'EF',
    avatarBg: 'bg-amber-600',
    location: 'Poblacion, Makati',
    timeAgo: '3h',
    caption:
      'Evening walk frames on 400 ISO film. Manila neon + warm street lanterns never miss 🎞️🌙',
    imageUrl: igStreetFilmImg,
    likes: 479,
    comments: [
      {
        id: 'ig3_c1',
        author: 'camille.v',
        avatarInitials: 'CV',
        avatarBg: 'bg-rose-500',
        text: 'Parang movie still!!',
        timeAgo: '2h',
      },
    ],
  },
];

export const TIKTALK_AMBIENT_POSTS: TikTalkAmbientPost[] = [
  {
    id: 'tt_amb_1',
    author: 'kyle.codes',
    handle: 'kyle.codes',
    avatarInitials: 'KC',
    avatarBg: 'bg-cyan-600',
    timeAgo: '22m',
    caption: 'Day in the life of a 22yo IT support dev in Manila 💻☕ late-night desk setup tour + keyboard sound test!',
    hashtags: ['#techph', '#desksetup', '#maniladev', '#dayinthelife'],
    audioTrack: 'Lo-Fi Manila Rain (Original Sound) · kyle.codes',
    duration: '0:42',
    imageUrl: ttDeskVlogImg,
    gradientBg: 'from-slate-900 via-zinc-900 to-black',
    likes: 12400,
    shares: 842,
    bookmarks: 2310,
    comments: [
      {
        id: 'tt1_c1',
        author: 'jenn.ui',
        avatarInitials: 'JU',
        avatarBg: 'bg-rose-600',
        text: 'Anong monitor light bar yan bro?? Ang cozy ng vibe!',
        timeAgo: '14m',
      },
      {
        id: 'tt1_c2',
        author: 'andre_it',
        avatarInitials: 'AI',
        avatarBg: 'bg-indigo-600',
        text: 'Manifesting this setup on my first IT internship 🙏',
        timeAgo: '8m',
      },
    ],
  },
  {
    id: 'tt_amb_2',
    author: 'bianca.bites',
    handle: 'bianca.bites',
    avatarInitials: 'BB',
    avatarBg: 'bg-rose-600',
    timeAgo: '1h',
    caption: '₱200 street food challenge sa Makati night market! Best smoky pork BBQ + isaw after overtime 🔥🍢',
    hashtags: ['#manilafoodtrip', '#streetfoodph', '#makatinights', '#fyp'],
    audioTrack: 'Midnight Grill Groove · StreetBeats PH',
    duration: '0:58',
    imageUrl: ttStreetfoodNightImg,
    gradientBg: 'from-amber-950 via-stone-900 to-black',
    likes: 28900,
    shares: 3140,
    bookmarks: 6420,
    comments: [
      {
        id: 'tt2_c1',
        author: 'miguel.r',
        avatarInitials: 'MR',
        avatarBg: 'bg-emerald-600',
        text: 'Bakit ko to napanood ng 11 PM 😭 nagutom tuloy ako!',
        timeAgo: '39m',
      },
    ],
  },
  {
    id: 'tt_amb_3',
    author: 'cyber.tita',
    handle: 'cyber.tita',
    avatarInitials: 'CT',
    avatarBg: 'bg-violet-600',
    timeAgo: '3h',
    caption: 'POV: You clicked a weird "ILOVEYOU" email attachment at work and now IT Security is walking toward your desk 👀🚨',
    hashtags: ['#cybersecurity', '#officehumor', '#itlife', '#phishing'],
    audioTrack: 'Dramatic Violin Alert · OfficeSounds',
    duration: '0:27',
    imageUrl: null,
    gradientBg: 'from-rose-950 via-slate-900 to-zinc-950',
    likes: 41200,
    shares: 7850,
    bookmarks: 5190,
    comments: [
      {
        id: 'tt3_c1',
        author: 'hr_karen',
        avatarInitials: 'HK',
        avatarBg: 'bg-amber-600',
        text: 'HAHAHA legit nangyari to sa prev company ko, nag-panic buong floor 💀',
        timeAgo: '2h',
      },
    ],
  },
];
