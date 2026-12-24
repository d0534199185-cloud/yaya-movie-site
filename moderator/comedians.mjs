// Israeli stand-up comedians streamed from YouTube (owner's decision, 16.12.2026: "all of them").
// Names were taken from the titles of Comedy Bar T.V (the club's channel): a video goes to the
// comedian whose name appears in its title. `aliases` are other spellings seen in titles.
// `channelId` = the comedian's own channel (checked by hand on 16.12.2026), imported in full.
// Not found as their own channel (so only via the club, if at all): עדי אשכנזי, שלום אסייג,
// אדיר מילר, גורי אלפי, עידו רוזנבלום; "איתי לוי" on YouTube is the singer, not the comedian.
export const COMEDY_BAR = 'UCVbCUgpl_9DA0iUsS_rkIbQ'

export const COMEDIANS = [
  { id: 'shahar-hason', name: 'שחר חסון', aliases: ['Shahar Hason', 'חסון'] },
  { id: 'daniel-cohen', name: 'דניאל כהן' },
  { id: 'oren-zuzel', name: 'אורן זוזל', channelId: 'UCi77HD3aLS5S7N9uVcRjlIw' },
  { id: 'nahum-didi', name: 'נחום דידי' },
  { id: 'dotan-raviv', name: 'דותן רביד' },
  { id: 'muhammad-naama', name: 'מוחמד נעמה', channelId: 'UCvUeI4o2UG_OUOB4Q8DQnmQ' },
  { id: 'roni-sasson', name: 'רוני ששון', channelId: 'UCIkie_ZIasChMq8PsSzvAqA' },
  { id: 'ohad-mimran', name: 'אוהד מימרן', channelId: 'UC_tJ4vn8ioqRV23SuiJEBHA' },
  { id: 'lior-dubdevani', name: 'ליאור דובדבני' },
  { id: 'amiram-tobias', name: 'אמירם טובים', channelId: 'UCRJBNO5vIDJ4omc_OoOBZ3w' },
  { id: 'yossi-panso', name: 'יוסי פנסו' },
  { id: 'elad-david', name: 'אלעד דוד' },
  { id: 'oren-yadgar', name: 'אורן יאדגר' },
  { id: 'karin-paz', name: 'קארין פז' },
  { id: 'eyal-rosenberg', name: 'איל רוזנברג' },
  { id: 'kobi-kuriat', name: 'קובי קוריאט', channelId: 'UCWYY83E1SmEgUsNDMCqi45A' },
  { id: 'adam-sharon', name: 'אדם שרון' },
  { id: 'idan-ben-david', name: 'עידן בן דוד' },
  { id: 'kennedy-abelson', name: 'קנדי אבלסון' },
  { id: 'eldad-shitrit', name: 'אלדד שטרית' },
  { id: 'nofar-suisa', name: 'נופר סויסה', aliases: ['נופר סוויסה'], channelId: 'UCN6Uhf-gqr6r7bRyLiTrxcg' },
  { id: 'marina-akilov', name: 'מרינה אקילוב', channelId: 'UCMnhkGD9uLIoqd8xc7n3cfw' },
  { id: 'sigal-kahana', name: 'סיגל כהנא', channelId: 'UCCqBJ8xp4MFTszypBcKH-Ow' },
  { id: 'miki-geva', name: 'מיקי גבע' },
  { id: 'may-sayag', name: 'מאי סייג' },
  { id: 'dedi-gal', name: 'דדי גל' },
  { id: 'yossi-trabelsi', name: 'יוסי טרבלוס', channelId: 'UCUMIDHzBUMZeDv0vvsm2hRw' },
  { id: 'dudi-rosenthal', name: 'דודי רוזנטל' },
  { id: 'ofer-pfeifer', name: 'עופר פיפר' },
  { id: 'eliyahu-baruch', name: 'אליהו ברוך' },
  { id: 'daniel-golpur', name: 'דניאל גולפור', channelId: 'UCTWbZLqMCGz3uWxOmdE4CyA' },
  { id: 'liron-romano', name: 'לירון רומנו', channelId: 'UCDaWjmVga4ps65B8kEcUE_Q' },
  { id: 'lioz-cohen', name: 'ליעוז כהן' },
  { id: 'moshe-ferster', name: 'משה פרסטר' },
  { id: 'guy-levy', name: 'גיא לוי' },
  { id: 'or-levy', name: 'אור לוי' },
  { id: 'ori-zeitlin', name: 'אורי צייטלין', channelId: 'UCDA9K9aIco5ySw89bUGW6SQ' },
  { id: 'nadav-handler', name: 'נדב הנדלר' },
  { id: 'oded-menster', name: 'עודד מנסטר', channelId: 'UC7N8xGB9kiJ_7waCF23BLeQ' },
  { id: 'dani-kamushevich', name: 'דני קמושביץ', channelId: 'UC9Y5iJBgoqfumbrpM30hGHQ' },
  { id: 'erez-shalem', name: 'ארז שלם', channelId: 'UCkEYf-oZrlvcHDVsVWQPr_Q' },
  { id: 'meni-malka', name: 'מני מלכה' },
  { id: 'sheshi-mato', name: 'ששי מטו' },
  { id: 'michael-naumenko', name: 'מיכאל נאומנקו' },
  { id: 'ofer-schechter', name: 'עפר שכטר', channelId: 'UCpXWeFr6kBDIp0_nkKjVOLQ' },
  { id: 'shuki-david', name: 'שוקי דוד', channelId: 'UCLQOHr_7E8tz0FsceqyQ1NQ' },
  { id: 'ilan-kovac', name: "אילן קובץ'" },
  { id: 'sagiv-friedman', name: 'שגיב פרידמן', channelId: 'UCJvOxb1sTdu_A4IoHKMU7ow' },
  { id: 'idan-ronen', name: 'עידן רונן', channelId: 'UCofEMnYLHa-ehmfHQ3o2Edg' },
  { id: 'alex-hudiakov', name: 'אלכס חודיאקוב' },
  { id: 'itay-levy', name: 'איתי לוי' },
  { id: 'meital-avni', name: 'מיטל אבני' },
  { id: 'or-simcha', name: 'אור שמחה' },
  { id: 'yaron-berlad', name: 'ירון ברלד' },
  { id: 'ofer-hazon', name: 'עופר חזון', channelId: 'UCESQ8eubZMVLHCp5fPUvGYQ' },
  { id: 'tamari-shahar', name: 'תמרי שחר', channelId: 'UC4rcOCxejCV95TK9nkRYx4w' },
  { id: 'lior-pauker', name: 'ליאור פאוקר', channelId: 'UCF699Rhce9g0GCoMFSvvONQ' },
  { id: 'or-mandaba', name: 'אור מנדבה' },
  { id: 'omer-turbati', name: 'עומר טורבתי' },
  // Comedy groups seen on the club's channel.
  { id: 'tzemed-shinayim', name: 'צמד שיניים', channelId: 'UCcCQ4nMLzDXmVPLO6O-CAsA' },
  { id: 'hayeshiva-basalon', name: 'הישיבה בסלון' },
  { id: 'mekushkashim', name: 'מקושקשים' },
  // Comedians with their own channel (not in the club's titles).
  { id: 'ori-hizkiya', name: 'אורי חזקיה', channelId: 'UCg-f-fRx5FlpK05ZpsZmUoQ' },
  // Added by the owner, 16.12.2026.
  { id: 'amir-moyal', name: 'אמיר מויאל', channelId: 'UCfnkJQRla5jK2I5W7qLI6QA' },
  { id: 'underdos', name: 'אנדרדוס', channelId: 'UCBgrXv7RnYqMA3oKIY033AQ' },
  { id: 'yair-yaakobi', name: 'יאיר יעקבי', channelId: 'UC7g8OIE6BXD-dECXDL6BGow' },
  { id: 'nadav-naveh', name: 'נדב נוה', aliases: ['נדב נווה'], channelId: 'UCiGXQyV2DMEFyt1agByOQEA' },
  { id: 'ben-ben-baruch', name: 'בן בן ברוך', channelId: 'UCS9efR2JL_zS4qkjG7BNCGA' },
  { id: 'sagi-kors', name: 'שגיא קורס', channelId: 'UCUi_xZWB3Ppa_AWitW6W9sw' },
  // Not a comedian: a channel collecting Israeli TikTok clips (owner's request, 16.12.2026).
  // Mixed content, so every video goes through the AI moderator first (moderated: true).
  { id: 'tiktok-israel', name: 'טיקטוק ישראל', channelId: 'UCmaWni_9Bmk0TEMCZ3_zIlQ', moderated: true, channelType: 'general' },
  // ── Free, licensed movie channels (owner's request, 16.12.2026) → the Movies tab.
  // kind 'movies': only videos of 40+ minutes become movies; requireCaptions = only movies that
  // have subtitles (shown in Hebrew via YouTube's translation); every movie goes through the AI
  // moderator (owner: "everything except sexual content").
  { id: 'popcornflix', name: 'Popcornflix', channelId: 'UCVFYikepF-avelvuIaQ_lHA', kind: 'movies', channelType: 'movies', moderated: true, requireCaptions: true, subtitles: 'he' },
  { id: 'filmrise', name: 'FilmRise Movies', channelId: 'UC8IHAQMuiJdY6ALuhG7iU8Q', kind: 'movies', channelType: 'movies', moderated: true, requireCaptions: true, subtitles: 'he' },
  { id: 'maverick', name: 'Maverick Movies', channelId: 'UC2u3R3pjOiPZu4LtTlKkxdw', kind: 'movies', channelType: 'movies', moderated: true, requireCaptions: true, subtitles: 'he' },
  // Owner: "a lot of action movies too" (16.12.2026) – the largest free-movie channel, mostly action.
  { id: 'movie-central', name: 'Movie Central', channelId: 'UCGBzBkV-MinlBvHBzZawfLQ', kind: 'movies', channelType: 'movies', moderated: true, requireCaptions: true, subtitles: 'he' },
  // Israeli, in Hebrew (no translation needed): the public broadcaster's archive and the government film service.
  { id: 'kan-archive', name: 'כאן ארכיון', channelId: 'UCNeddAJjp9vxE4gcuQlc4WA', kind: 'movies', channelType: 'movies', moderated: true, defaultGenre: 'דוקומנטרי' },
  { id: 'israel-film-service', name: 'שירות הסרטים הישראלי', channelId: 'UCo4fro-KAajzWRUpUWz-BJQ', kind: 'movies', channelType: 'movies', moderated: true, defaultGenre: 'דוקומנטרי' },
  { id: 'benhak', name: 'דיבוב מצחיק', channelId: 'UCtW57MnVTV4u5_vJI_wIApw' }, // @benhak, owner's request
  // Added by the owner, 24.12.2026.
  { id: 'daniel-chen', name: 'דניאל חן', channelId: 'UCNtIec80_4cJgyr8qRvbvwQ' }, // @danielstandup
  { id: 'mia-dagan', name: 'מיה דגן', channelId: 'UCyuST5tDBibMjcJ-9ysCvdQ' }, // הערוץ הרשמי
  { id: 'ori-broyer', name: 'אורי ברויר', channelId: 'UCsxjrDzfTIdKYWpWSe1p8mw' }, // @oribroyer
  { id: 'israel-katorza', name: 'ישראל קטורזה', channelId: 'UC8L-3VksLmvt3b77icz_cBA' },
  { id: 'moadon-layla', name: 'מועדון לילה', channelId: 'UCJMjxRhbvdUv06uXH-dRtnA' },
  { id: 'moty-aharonovich', name: "מוטי אהרונוביץ'", aliases: ['מוטי אהרונוביץ'], channelId: 'UCvF-A-ns_aztyTqraBXFXqg' }, // @motyaharo
  { id: 'guy-hochman', name: 'גיא הוכמן', aliases: ['גאי הוכמן'], channelId: 'UC84elJILaMjDNqGIEIX_Gbg' }, // @niceguyisrael
  { id: 'omer-koly', name: 'עומר קולי', channelId: 'UCV4B7YRAbOFLdxEzEJUngeg' }, // @omerkoly
  // Rabbis' channels (owner, 24.12.2026): long talks go to the Stand-up tab.
  // הרב ליאור גלזר has 12,486 videos: all his shorts (Shorts playlist) + long ones from the last year only.
  { id: 'lior-glazer', name: 'הרב ליאור גלזר', aliases: ['הרב גלזר'], channelId: 'UCPN5dUxxNyashiA9YTg-d-A', maxAgeDays: 365, shortsAll: true }, // @glazerland
  { id: 'yaakov-hamo', name: 'יעקב חמו', channelId: 'UC1qzhi2adUbwEmJcRsuyuPw' },
  // הרב שמעון פרץ: waiting for the owner's link.
  // Not added (24.12.2026): שלום אסייג, אדיר מילר – no official channel (fan pages only);
  // דניאל אסייג – unclear which channel is the comedian's.
  // Foreign comedians (owner's request, 16.12.2026): official channels only, with Hebrew
  // subtitles turned on in the player (YouTube's captions / auto-translate).
  // Kevin Hart: his own Laugh Out Loud Network channel, only videos with his name in the title.
  { id: 'kevin-hart', name: 'קווין הארט', channelId: 'UCLRmIdRJgLfmdpJufmBhBuA', titleIncludes: ['Kevin Hart'], subtitles: 'he' },
  { id: 'yohay-sponder', name: 'יוחאי ספונדר', channelId: 'UC-9wDB8k1WRfMKnHk3XW4Qw' },
]

// Single videos the owner asked for (16.12.2026), from official channels only: each goes in as
// given, with no AI check (the owner picked them). Disney Junior Israel, ערוץ הופ!, ערוץ בייבי.
export const EXTRA_VIDEOS = [
  ...['DC88JxtAVks', 'weNxMDuZQ7Q', '_7LDTcMqMw4', 'bwbE61dVRN8', 'bFn7CQ54WK8', 'Y-gobEXfQqE', 'h20BFP6Hnvk', '47wRIA4b6ks', 'mMA976-cEyg', 'ATGtMw0XWC4', 'IXX2-oP4ZEg', 'e4sFL9znVKk', 'gk2GHmXemZQ'].map(
    (id) => ({ id, type: 'movie', category: 'מצויר', channel: { id: 'disney-junior-il', name: 'Disney Junior Israel' } }),
  ),
  { id: 'EW7SLjuA624', type: 'movie', category: 'מצויר', channel: { id: 'hop', name: 'ערוץ הופ!' } },
  { id: 'mQ267fcta6c', type: 'movie', category: 'מצויר', channel: { id: 'baby-tv-il', name: 'ערוץ בייבי' } },
  { id: 'i-XmQJvz154', type: 'movie', category: 'מצויר', channel: { id: 'baby-tv-il', name: 'ערוץ בייבי' } },
]
