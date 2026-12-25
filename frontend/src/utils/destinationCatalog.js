// Curated client-side landmark expansions & 3-tier hotels for instant What-If simulation

const EXTRA_CURATED_LANDMARKS = {
  tokyo: [
    {
      title: 'Senso-ji Ancient Temple & Nakamise Dori',
      venue_name: 'Sensō-ji (金龍山浅草寺)',
      neighborhood: 'Asakusa, Taito Ward',
      location: '2-3-1 Asakusa, Taito City, Tokyo',
      category: 'Historic & Spiritual',
      search_query: 'Sensō-ji Temple, Asakusa, Tokyo',
      duration: '2.5 hours',
      lat: 35.7148,
      lng: 139.7967,
      description: 'Tokyo’s oldest Buddhist sanctuary entered through Kaminarimon Thunder Gate and Nakamise shopping lane.',
      tips: 'Visit before 9 AM to experience quiet incense rituals.'
    },
    {
      title: 'Meiji Jingu Sacred Forest Shrine',
      venue_name: 'Meiji Jingū (明治神宮)',
      neighborhood: 'Yoyogikamizonocho, Shibuya Ward',
      location: '1-1 Yoyogikamizonocho, Shibuya City, Tokyo',
      category: 'Heritage & Nature',
      search_query: 'Meiji Jingu Shrine, Harajuku, Tokyo',
      duration: '2 hours',
      lat: 35.6764,
      lng: 139.6993,
      description: 'Shinto imperial shrine nestled within 170 acres of evergreen sacred forest.',
      tips: 'Bow once under the cypress Torii gate and cleanse hands at the Temizuya.'
    },
    {
      title: 'Tsukiji Outer Market Epicurean Discovery',
      venue_name: 'Tsukiji Outer Market (築地場外市場)',
      neighborhood: 'Tsukiji, Chuo Ward',
      location: '4-16-2 Tsukiji, Chuo City, Tokyo',
      category: 'Culinary & Culture',
      search_query: 'Tsukiji Outer Market, Chuo, Tokyo',
      duration: '2.5 hours',
      lat: 35.6655,
      lng: 139.7708,
      description: 'Historic culinary bazaar featuring fresh sashimi, dashi tamagoyaki, matcha desserts, and artisan knives.',
      tips: 'Eat beside vendor stalls; walking while eating is discouraged.'
    },
    {
      title: 'Shibuya Scramble Crossing & Hachiko Memorial',
      venue_name: 'Shibuya Scramble Crossing',
      neighborhood: 'Dogenzaka, Shibuya Ward',
      location: '2-2-1 Dogenzaka, Shibuya City, Tokyo',
      category: 'Modern Metropolis',
      search_query: 'Shibuya Scramble Crossing, Shibuya, Tokyo',
      duration: '2 hours',
      lat: 35.6595,
      lng: 139.7005,
      description: 'World-famous multi-way crossing framed by neon LED facades and the Hachiko statue.',
      tips: 'Head up to Shibuya Sky or surrounding upper terraces for aerial views.'
    },
    {
      title: 'Akihabara Electric Town & Pop Culture District',
      venue_name: 'Akihabara Electric Town',
      neighborhood: 'Sotokanda, Chiyoda Ward',
      location: 'Sotokanda, Chiyoda City, Tokyo',
      category: 'Pop Culture & Tech',
      search_query: 'Akihabara Electric Town, Chiyoda, Tokyo',
      duration: '3 hours',
      lat: 35.6984,
      lng: 139.7731,
      description: 'Global epicenter of electronics, anime, retro gaming, and hobby towers.',
      tips: 'Chuo-dori becomes pedestrian-only on Sunday afternoons.'
    },
    {
      title: 'Shinjuku Gyoen National Garden & Teahouse',
      venue_name: 'Shinjuku Gyoen National Garden',
      neighborhood: 'Shinjuku, Shinjuku Ward',
      location: '11 Naitomachi, Shinjuku City, Tokyo',
      category: 'Imperial Gardens & Botany',
      search_query: 'Shinjuku Gyoen, Tokyo',
      duration: '2.5 hours',
      lat: 35.6852,
      lng: 139.71,
      description: '144-acre landscaped gardens blending Japanese, French, and English garden styles.',
      tips: 'Relax with whisked matcha at the traditional Rakuutei teahouse.'
    },
    {
      title: 'Tokyo National Museum & Ueno Cultural Park',
      venue_name: 'Tokyo National Museum (東京国立博物館)',
      neighborhood: 'Ueno Park, Taito Ward',
      location: '13-9 Uenokoen, Taito City, Tokyo',
      category: 'National Treasures & Samurai Armor',
      search_query: 'Tokyo National Museum, Ueno, Tokyo',
      duration: '3 hours',
      lat: 35.7188,
      lng: 139.7765,
      description: 'Japan’s oldest national museum displaying samurai armor, lacquerware, and ukiyo-e prints.',
      tips: 'Visit the Honkan Japanese Gallery early.'
    },
    {
      title: 'Roppongi Hills Mori Art Museum & Tokyo City View',
      venue_name: 'Mori Art Museum & Tokyo City View',
      neighborhood: 'Roppongi, Minato Ward',
      location: '6-10-1 Roppongi, Minato City, Tokyo',
      category: 'Contemporary Art & Panoramic Skyline',
      search_query: 'Mori Art Museum, Roppongi, Tokyo',
      duration: '2 hours',
      lat: 35.6605,
      lng: 139.7292,
      description: 'Contemporary art gallery on the 53rd floor overlooking Tokyo Tower.',
      tips: 'Arrive just before dusk to watch city lights turn on.'
    },
    {
      title: 'Nezu Shrine & Vermilion Torii Tunnel Walk',
      venue_name: 'Nezu Shrine (根津神社)',
      neighborhood: 'Nezu, Bunkyo Ward',
      location: '1-28-9 Nezu, Bunkyo City, Tokyo',
      category: 'Historic Shinto Shrine',
      search_query: 'Nezu Shrine, Bunkyo, Tokyo',
      duration: '1.5 hours',
      lat: 35.7202,
      lng: 139.7618,
      description: '1706 Edo-period shrine famed for its tranquil hillside vermilion torii tunnel.',
      tips: 'Quiet spiritual retreat off the main tourist trail.'
    },
    {
      title: 'Yanaka Ginza Historic Shitamachi Promenade',
      venue_name: 'Yanaka Ginza Shopping Street',
      neighborhood: 'Yanaka, Taito Ward',
      location: '3-13-1 Yanaka, Taito City, Tokyo',
      category: 'Old Edo Nostalgia & Street Food',
      search_query: 'Yanaka Ginza, Taito, Tokyo',
      duration: '2 hours',
      lat: 35.7275,
      lng: 139.7686,
      description: 'Preserved pre-war pedestrian shopping street with craft snacks and vintage charm.',
      tips: 'Watch sunset from the Yuyake Dandan staircase.'
    },
    {
      title: 'Imperial Palace East Gardens & Nijubashi Bridge',
      venue_name: 'Imperial Palace East Gardens (皇居東御苑)',
      neighborhood: 'Chiyoda, Chiyoda Ward',
      location: '1-1 Chiyoda, Chiyoda City, Tokyo',
      category: 'Feudal Castle Ruins & Gardens',
      search_query: 'Imperial Palace East Gardens, Tokyo',
      duration: '2 hours',
      lat: 35.6852,
      lng: 139.757,
      description: 'Edo Castle stone ramparts, Ninomaru gardens, and moats in central Tokyo.',
      tips: 'Admission is free; closed Mondays and Fridays.'
    },
    {
      title: 'Ginza Flagship Architecture & Chuo-Dori Walk',
      venue_name: 'Ginza Six & Chuo-Dori Avenue',
      neighborhood: 'Ginza, Chuo Ward',
      location: '6-10-1 Ginza, Chuo City, Tokyo',
      category: 'Luxury Architecture & Design',
      search_query: 'Ginza Six, Ginza, Tokyo',
      duration: '2 hours',
      lat: 35.6696,
      lng: 139.764,
      description: 'Contemporary flagship architecture and historic Ginza department stores.',
      tips: 'Visit the free Ginza Six rooftop garden.'
    },
    {
      title: 'Odaiba Waterfront Promenade & Rainbow Bridge',
      venue_name: 'Odaiba Seaside Park & Fuji TV Building',
      neighborhood: 'Daiba, Minato Ward',
      location: '1-4 Daiba, Minato City, Tokyo',
      category: 'Futuristic Bay & Waterfront Vistas',
      search_query: 'Odaiba Seaside Park, Minato, Tokyo',
      duration: '2.5 hours',
      lat: 35.6298,
      lng: 139.7753,
      description: 'Waterfront island promenade overlooking Tokyo Bay and the illuminated Rainbow Bridge.',
      tips: 'Ride the Yurikamome monorail from Shimbashi for scenic bay views.'
    },
    {
      title: 'teamLab Planets Immersive Digital Art Museum',
      venue_name: 'teamLab Planets TOKYO DMM',
      neighborhood: 'Toyosu, Koto Ward',
      location: '6-1-16 Toyosu, Koto City, Tokyo',
      category: 'Interactive Digital Art',
      search_query: 'teamLab Planets, Toyosu, Tokyo',
      duration: '2.5 hours',
      lat: 35.6491,
      lng: 139.7898,
      description: 'Full-body immersive light and water art installations in Toyosu.',
      tips: 'Wear pants that easily roll up above the knees.'
    },
    {
      title: 'Kanda Myojin Historic Shrine & Edo Heritage',
      venue_name: 'Kanda Myojin Shrine (神田明神)',
      neighborhood: 'Sotokanda, Chiyoda Ward',
      location: '2-16-2 Sotokanda, Chiyoda City, Tokyo',
      category: 'Ancient Shrine & Tech Blessings',
      search_query: 'Kanda Myojin Shrine, Chiyoda, Tokyo',
      duration: '1.5 hours',
      lat: 35.702,
      lng: 139.7679,
      description: '1,300-year-old shrine overlooking Akihabara, famous for technology protection charms.',
      tips: 'Look for the unique IT security omamori amulets.'
    },
    {
      title: 'Hamarikyu Gardens & Tea Pavilion on Tokyo Bay',
      venue_name: 'Hamarikyu Gardens (浜離宮恩賜庭園)',
      neighborhood: 'Shiodome, Chuo Ward',
      location: '1-1 Hamarikyuteien, Chuo City, Tokyo',
      category: 'Historic Gardens & Tea',
      search_query: 'Hamarikyu Gardens, Chuo, Tokyo',
      duration: '2 hours',
      lat: 35.6598,
      lng: 139.7634,
      description: 'Edo-period tidal seawater pond gardens framed by Shiodome skyscrapers.',
      tips: 'Try matcha and wagashi sweets at Nakajima-no-Ochaya.'
    },
    {
      title: 'Rikugien Traditional Strolling Garden',
      venue_name: 'Rikugien Gardens (六義園)',
      neighborhood: 'Honkomagome, Bunkyo Ward',
      location: '6-16-3 Honkomagome, Bunkyo City, Tokyo',
      category: 'Cultural Landscape',
      search_query: 'Rikugien Gardens, Bunkyo, Tokyo',
      duration: '2 hours',
      lat: 35.733,
      lng: 139.7463,
      description: 'Classical Edo strolling garden featuring 88 miniature scenes from Waka poetry.',
      tips: 'Climb Fujishiro-toge hill for elevated pond vistas.'
    },
    {
      title: 'Kagurazaka Backstreets & Akagi Modern Shrine',
      venue_name: 'Akagi Shrine & Kagurazaka Alleyways',
      neighborhood: 'Kagurazaka, Shinjuku Ward',
      location: '1-10 Akagi Motomachi, Shinjuku City, Tokyo',
      category: 'Hidden Neighborhoods',
      search_query: 'Akagi Shrine, Kagurazaka, Tokyo',
      duration: '2 hours',
      lat: 35.7049,
      lng: 139.7361,
      description: 'Cobblestone backstreets housing artisan bakeries and Kengo Kuma’s glass shrine.',
      tips: 'Stroll narrow Hyogo Yokocho alley at twilight.'
    },
    {
      title: 'Tokyo Skytree & Sumida Riverwalk',
      venue_name: 'Tokyo Skytree (東京スカイツリー)',
      neighborhood: 'Oshiage, Sumida Ward',
      location: '1-1-2 Oshiage, Sumida City, Tokyo',
      category: 'Skyline Observatory',
      search_query: 'Tokyo Skytree, Sumida, Tokyo',
      duration: '2 hours',
      lat: 35.7101,
      lng: 139.8107,
      description: '634-meter broadcasting tower offering sweeping Kanto plain and Mt. Fuji vistas.',
      tips: 'Cross the Sumida Riverwalk pedestrian bridge toward Asakusa.'
    },
    {
      title: 'Kappabashi Dougu Street Kitchencraft Walk',
      venue_name: 'Kappabashi Kitchen Town',
      neighborhood: 'Matsugaya, Taito Ward',
      location: '3-18-2 Matsugaya, Taito City, Tokyo',
      category: 'Culinary Craft & Design',
      search_query: 'Kappabashi Kitchen Street, Taito, Tokyo',
      duration: '1.5 hours',
      lat: 35.7145,
      lng: 139.7888,
      description: 'Famed culinary supply street selling hand-forged knives, ceramics, and sample food art.',
      tips: 'Most shops operate Monday through Saturday until 5 PM.'
    },
    {
      title: 'Shimokitazawa Vintage Lanes & Indie Cafes',
      venue_name: 'Shimokitazawa District',
      neighborhood: 'Kitazawa, Setagaya Ward',
      location: '2-24 Kitazawa, Setagaya City, Tokyo',
      category: 'Bohemian Culture & Vinyl',
      search_query: 'Shimokitazawa, Setagaya, Tokyo',
      duration: '2.5 hours',
      lat: 35.6616,
      lng: 139.6682,
      description: 'Walkable bohemian enclave known for vinyl record shops, vintage boutiques, and curry houses.',
      tips: 'Explore Reload and Bonus Track pedestrian complexes.'
    },
    {
      title: 'Daikanyama T-Site & Meguro River Walk',
      venue_name: 'Daikanyama T-Site & Nakameguro',
      neighborhood: 'Sarugakucho, Shibuya Ward',
      location: '17-5 Sarugakucho, Shibuya City, Tokyo',
      category: 'Architecture & Bookstores',
      search_query: 'Daikanyama T-Site, Shibuya, Tokyo',
      duration: '2 hours',
      lat: 35.649,
      lng: 139.6997,
      description: 'Award-winning architectural bookstore campus linked to leafy Meguro canal cafés.',
      tips: 'Enjoy specialty pour-over coffee along the canal.'
    },
    {
      title: 'Zojo-ji Temple & Tokyo Tower Night Silhouette',
      venue_name: 'Zōjō-ji Temple (増上寺)',
      neighborhood: 'Shibakoen, Minato Ward',
      location: '4-7-35 Shibakoen, Minato City, Tokyo',
      category: 'Historic Temple & Skyline',
      search_query: 'Zojo-ji Temple, Minato, Tokyo',
      duration: '1.5 hours',
      lat: 35.6574,
      lng: 139.7482,
      description: '14th-century Jodo Buddhism head temple framed dramatically beneath red Tokyo Tower.',
      tips: 'Best twilight photo angle is from the main temple courtyard.'
    },
    {
      title: 'Koishikawa Korakuen Classical Edo Garden',
      venue_name: 'Koishikawa Korakuen Garden',
      neighborhood: 'Koraku, Bunkyo Ward',
      location: '1-6-6 Koraku, Bunkyo City, Tokyo',
      category: 'Edo Landscape Heritage',
      search_query: 'Koishikawa Korakuen, Bunkyo, Tokyo',
      duration: '1.5 hours',
      lat: 35.7056,
      lng: 139.749,
      description: '17th-century feudal lord garden reproducing Japanese and Chinese scenic landscapes.',
      tips: 'Walk across the Full Moon stone arch bridge.'
    }
  ],
  istanbul: [
    {
      title: 'Hagia Sophia Grand Mosque (Ayasofya)',
      venue_name: 'Hagia Sophia (Ayasofya-i Kebir Cami-i Şerifi)',
      neighborhood: 'Sultanahmet, Fatih',
      location: 'Sultanahmet Square, Fatih, Istanbul',
      category: 'History & Architecture',
      search_query: 'Hagia Sophia, Sultanahmet, Istanbul',
      duration: '2.5 hours',
      lat: 41.0086,
      lng: 28.9802,
      description: '537 AD Byzantine masterpiece famed for its soaring 55-meter dome and mosaics.',
      tips: 'Modest attire required; foreign visitor gallery entrance is on the southern side.'
    },
    {
      title: 'Blue Mosque (Sultan Ahmed Mosque)',
      venue_name: 'Sultan Ahmed Mosque',
      neighborhood: 'Sultanahmet, Fatih',
      location: 'Atmeydanı Cd. No:7, Fatih, Istanbul',
      category: 'Spiritual & Architectural',
      search_query: 'Blue Mosque, Sultanahmet, Istanbul',
      duration: '1.5 hours',
      lat: 41.0054,
      lng: 28.9768,
      description: '17th-century mosque adorned with six minarets and over 20,000 Iznik tiles.',
      tips: 'Free admission outside daily prayer times.'
    },
    {
      title: 'Topkapi Palace & Imperial Harem',
      venue_name: 'Topkapi Palace (Topkapı Sarayı)',
      neighborhood: 'Cankurtaran, Fatih',
      location: 'Cankurtaran, Fatih, Istanbul',
      category: 'Imperial History',
      search_query: 'Topkapi Palace, Istanbul',
      duration: '3 hours',
      lat: 41.0115,
      lng: 28.9834,
      description: 'Four-courtyard Ottoman imperial palace overlooking the Bosphorus and Golden Horn.',
      tips: 'Include the Harem pass for historic tiled chambers.'
    },
    {
      title: 'Basilica Cistern (Yerebatan Sarnıcı)',
      venue_name: 'Basilica Cistern',
      neighborhood: 'Sultanahmet, Fatih',
      location: 'Alemdar, Yerebatan Cd. 1/3, Fatih, Istanbul',
      category: 'Ancient Engineering',
      search_query: 'Basilica Cistern, Sultanahmet, Istanbul',
      duration: '1.5 hours',
      lat: 41.0084,
      lng: 28.9779,
      description: 'Subterranean 6th-century water reservoir with 336 marble columns and Medusa bases.',
      tips: 'Arrive early or pre-book timed entry.'
    },
    {
      title: 'Grand Bazaar & Historical Covered Streets',
      venue_name: 'Grand Bazaar (Kapalıçarşı)',
      neighborhood: 'Beyazıt, Fatih',
      location: 'Beyazıt, Fatih, Istanbul',
      category: 'Culture & Shopping',
      search_query: 'Grand Bazaar, Istanbul',
      duration: '2.5 hours',
      lat: 41.0107,
      lng: 28.968,
      description: 'Historic covered market spanning 60+ vaulted alleys of ceramics, rugs, and lanterns.',
      tips: 'Closed on Sundays; polite bargaining is customary.'
    },
    {
      title: 'Galata Tower & Istiklal Avenue Walk',
      venue_name: 'Galata Tower (Galata Kulesi)',
      neighborhood: 'Bereketzade, Beyoğlu',
      location: 'Bereketzade, Beyoğlu, Istanbul',
      category: 'Panoramic Viewpoint',
      search_query: 'Galata Tower, Beyoğlu, Istanbul',
      duration: '2.5 hours',
      lat: 41.0256,
      lng: 28.9741,
      description: '14th-century Genoese stone tower offering 360-degree views of Old Istanbul.',
      tips: 'Ride the red T2 heritage tram along Istiklal Street.'
    },
    {
      title: 'Bosphorus Public Sunset Ferry Cruise',
      venue_name: 'Şehir Hatları Bosphorus Ferry Pier',
      neighborhood: 'Eminönü / Karaköy',
      location: 'Eminönü Ferry Terminal, Fatih, Istanbul',
      category: 'Scenic Waterways',
      search_query: 'Eminönü Ferry Terminal, Istanbul',
      duration: '2 hours',
      lat: 41.0185,
      lng: 28.974,
      description: 'Sail between Europe and Asia on municipal commuter ferries past waterfront palaces.',
      tips: 'Use Istanbulkart on municipal Şehir Hatları ferries.'
    },
    {
      title: 'Kadıköy & Moda Asian Side Discovery',
      venue_name: 'Kadıköy Historic Market',
      neighborhood: 'Caferağa, Kadıköy',
      location: 'Caferağa, Kadıköy, Istanbul',
      category: 'Local Life & Gastronomy',
      search_query: 'Kadıköy Market, Moda, Istanbul',
      duration: '3 hours',
      lat: 40.9897,
      lng: 29.0254,
      description: 'Vibrant Asian-side market streets, specialty roasters, and Moda seaside promenade.',
      tips: 'Take the dusk return ferry back to Karaköy.'
    },
    {
      title: 'Süleymaniye Mosque & Golden Horn Terrace',
      venue_name: 'Süleymaniye Mosque (Süleymaniye Camii)',
      neighborhood: 'Süleymaniye, Fatih',
      location: 'Prof. Sıddık Sami Onar Cd. No:1, Fatih, Istanbul',
      category: 'Imperial Mosque & Panorama',
      search_query: 'Süleymaniye Mosque, Fatih, Istanbul',
      duration: '2 hours',
      lat: 41.0163,
      lng: 28.9644,
      description: 'Mimar Sinan’s imperial masterpiece crowning the Third Hill of Istanbul.',
      tips: 'Walk out to the terrace overlooking the Golden Horn.'
    },
    {
      title: 'Dolmabahçe Palace & Bosphorus Chambers',
      venue_name: 'Dolmabahçe Palace (Dolmabahçe Sarayı)',
      neighborhood: 'Vişnezade, Beşiktaş',
      location: 'Dolmabahçe Cd., Beşiktaş, Istanbul',
      category: '19th-Century Royal Palace',
      search_query: 'Dolmabahçe Palace, Beşiktaş, Istanbul',
      duration: '2.5 hours',
      lat: 41.0392,
      lng: 29.0003,
      description: '19th-century waterfront Ottoman palace with Crystal Staircase and ceremonial hall.',
      tips: 'Closed Mondays; morning entry avoids tour crowds.'
    },
    {
      title: 'Chora Church & Byzantine Land Walls',
      venue_name: 'Kariye Mosque (Chora Church)',
      neighborhood: 'Dervişali, Fatih',
      location: 'Kariye Cami Sk. No:18, Fatih, Istanbul',
      category: 'Byzantine Mosaics & Fortifications',
      search_query: 'Chora Church, Fatih, Istanbul',
      duration: '2 hours',
      lat: 41.0313,
      lng: 28.9392,
      description: 'Celebrated 14th-century late-Byzantine mosaics beside Theodosian defensive walls.',
      tips: 'Combine with nearby Edirnekapı wall walk.'
    },
    {
      title: 'Egyptian Spice Bazaar & Rüstem Pasha Mosque',
      venue_name: 'Spice Bazaar (Mısır Çarşısı) & Rüstem Pasha Mosque',
      neighborhood: 'Rüstem Paşa, Fatih',
      location: 'Erzak Ambarı Sok. No:92, Fatih, Istanbul',
      category: 'Historic Bazaars & Iznik Ceramics',
      search_query: 'Spice Bazaar, Eminönü, Istanbul',
      duration: '2 hours',
      lat: 41.0166,
      lng: 28.9705,
      description: '1660 spice market adjacent to Rüstem Pasha Mosque’s vivid cobalt Iznik tiles.',
      tips: 'Look for the stone steps up to Rüstem Pasha terrace.'
    },
    {
      title: 'Pierre Loti Hill & Eyüp Historic Teleferik',
      venue_name: 'Pierre Loti Cafe & Eyüp Cable Car',
      neighborhood: 'Eyüp Merkez, Eyüpsultan',
      location: 'İdris Köşkü Cd., Eyüpsultan, Istanbul',
      category: 'Panoramic Viewpoint & Historic Cafe',
      search_query: 'Pierre Loti Hill, Eyüpsultan, Istanbul',
      duration: '2 hours',
      lat: 41.0543,
      lng: 28.9344,
      description: 'Hilltop open-air terrace reached by TF2 cable car above the Golden Horn.',
      tips: 'Enjoy Turkish coffee at golden hour.'
    },
    {
      title: 'Galata Mevlevi Lodge & Sufi Museum',
      venue_name: 'Galata Mevlevihanesi Museum',
      neighborhood: 'Şahkulu, Beyoğlu',
      location: 'Galip Dede Cd. No:15, Beyoğlu, Istanbul',
      category: 'Sufi Culture & Musical Heritage',
      search_query: 'Galata Mevlevihanesi Museum, Beyoğlu, Istanbul',
      duration: '1.5 hours',
      lat: 41.0284,
      lng: 28.9749,
      description: '1491 Sufi lodge featuring an octagonal wooden semahane and Ottoman manuscripts.',
      tips: 'Located right beside Tünel historic funicular.'
    },
    {
      title: 'Balat & Fener Historic Waterfront Walk',
      venue_name: 'Balat & Fener Heritage Quarter',
      neighborhood: 'Balat, Fatih',
      location: 'Yıldırım Cd., Balat, Fatih, Istanbul',
      category: 'Historic Colorful Architecture',
      search_query: 'Balat, Fatih, Istanbul',
      duration: '2.5 hours',
      lat: 41.0315,
      lng: 28.9482,
      description: 'Steep cobblestone lanes with pastel timber houses, vintage cafes, and historic churches.',
      tips: 'Walk Kiremit Street for iconic colorful facades.'
    },
    {
      title: 'Gülhane Park & Bosphorus Plane Tree Walk',
      venue_name: 'Gülhane Park',
      neighborhood: 'Cankurtaran, Fatih',
      location: 'Cankurtaran, Fatih, Istanbul',
      category: 'Imperial Gardens',
      search_query: 'Gülhane Park, Fatih, Istanbul',
      duration: '1.5 hours',
      lat: 41.0135,
      lng: 28.9818,
      description: 'Historic outer gardens of Topkapi Palace leading to the Set Üstü tea terrace.',
      tips: 'Great calm midday break right next to Sultanahmet.'
    },
    {
      title: 'Ortaköy Waterside Square & Bridge Promenade',
      venue_name: 'Ortaköy Mosque (Büyük Mecidiye Camii)',
      neighborhood: 'Ortaköy, Beşiktaş',
      location: 'Mecidiye, Beşiktaş, Istanbul',
      category: 'Waterfront & Architecture',
      search_query: 'Ortaköy Mosque, Beşiktaş, Istanbul',
      duration: '2 hours',
      lat: 41.0472,
      lng: 29.0268,
      description: 'Ornate Neo-Baroque waterside mosque framing the Bosphorus Bridge.',
      tips: 'Sample loaded kumpir baked potatoes by the pier.'
    },
    {
      title: 'Istanbul Archaeological Museums Complex',
      venue_name: 'Istanbul Archaeological Museums (İstanbul Arkeoloji Müzeleri)',
      neighborhood: 'Cankurtaran, Fatih',
      location: 'Osman Hamdi Bey Yokuşu, Fatih, Istanbul',
      category: 'Classical Antiquities',
      search_query: 'Istanbul Archaeological Museums, Fatih, Istanbul',
      duration: '2.5 hours',
      lat: 41.0117,
      lng: 28.9812,
      description: 'Three wings displaying the Alexander Sarcophagus and Treaty of Kadesh tablet.',
      tips: 'Located immediately beside Topkapi Palace outer gate.'
    },
    {
      title: 'Rumeli Fortress & Bebek Bosphorus Walk',
      venue_name: 'Rumeli Hisarı & Bebek Shore',
      neighborhood: 'Rumelihisarı, Sarıyer',
      location: 'Yahya Kemal Cd., Sarıyer, Istanbul',
      category: '15th-Century Fortress & Strait',
      search_query: 'Rumeli Fortress, Sarıyer, Istanbul',
      duration: '2.5 hours',
      lat: 41.0847,
      lng: 29.0567,
      description: '1452 fortress guarding the narrowest point of the Bosphorus above leafy Bebek.',
      tips: 'Walk south along the waterfront promenade to Bebek cafés.'
    },
    {
      title: 'Yıldız Park Woods & Historic Malta Pavilion',
      venue_name: 'Yıldız Park (Yıldız Parkı)',
      neighborhood: 'Yıldız, Beşiktaş',
      location: 'Yıldız, Beşiktaş, Istanbul',
      category: 'Urban Woodland & Palaces',
      search_query: 'Yıldız Park, Beşiktaş, Istanbul',
      duration: '2 hours',
      lat: 41.049,
      lng: 29.0156,
      description: 'Expansive hilltop imperial garden with Ottoman wooden pavilions and shaded trails.',
      tips: 'Stop for tea at historic Malta Köşkü.'
    },
    {
      title: 'Üsküdar Waterfront & Maiden’s Tower Sunset',
      venue_name: 'Maiden’s Tower (Kız Kulesi) Promenade',
      neighborhood: 'Salacak, Üsküdar',
      location: 'Salacak Sahil, Üsküdar, Istanbul',
      category: 'Asian Shore & Landmark',
      search_query: 'Salacak Promenade Maiden Tower, Üsküdar, Istanbul',
      duration: '2 hours',
      lat: 41.0211,
      lng: 29.0041,
      description: 'Asian-side waterfront cushions overlooking the islet Maiden’s Tower and Old City skyline.',
      tips: 'Arrive 30 minutes before sunset for unobstructed views.'
    },
    {
      title: 'Karaköy Waterfront Galleries & Passageways',
      venue_name: 'Istanbul Modern & Karaköy Pier',
      neighborhood: 'Kemankeş, Beyoğlu',
      location: 'Kılıçali Paşa, Beyoğlu, Istanbul',
      category: 'Contemporary Art & Waterfront',
      search_query: 'Istanbul Modern, Karaköy, Istanbul',
      duration: '2 hours',
      lat: 41.026,
      lng: 28.9831,
      description: 'Renzo Piano-designed contemporary art museum along the Bosphorus cruise waterfront.',
      tips: 'Enjoy rooftop terrace views overlooking Topkapi headland.'
    }
  ],
  paris: [
    {
      title: 'Eiffel Tower & Champ de Mars Gardens',
      venue_name: 'Eiffel Tower (Tour Eiffel)',
      neighborhood: '7th Arrondissement (Champ de Mars)',
      location: 'Champ de Mars, 5 Av. Anatole France, 75007 Paris',
      category: 'Iconic Monument & Skyline',
      search_query: 'Eiffel Tower, Paris',
      duration: '2.5 hours',
      lat: 48.8584,
      lng: 2.2945,
      description: 'Gustave Eiffel’s 1889 wrought-iron tower soaring 330 meters above the Seine.',
      tips: 'Watch the golden sparkle on the hour after dusk.'
    },
    {
      title: 'Musée du Louvre & Tuileries Garden',
      venue_name: 'Musée du Louvre',
      neighborhood: '1st Arrondissement',
      location: 'Rue de Rivoli, 75001 Paris',
      category: 'Art & Royal Palace',
      search_query: 'Louvre Museum, Paris',
      duration: '3.5 hours',
      lat: 48.8606,
      lng: 2.3376,
      description: 'World’s largest art museum housing the Mona Lisa and Winged Victory.',
      tips: 'Use Carrousel du Louvre entrance to save time.'
    },
    {
      title: 'Arc de Triomphe & Champs-Élysées Promenade',
      venue_name: 'Arc de Triomphe',
      neighborhood: '8th Arrondissement',
      location: 'Pl. Charles de Gaulle, 75008 Paris',
      category: 'Historic Monument & Vista',
      search_query: 'Arc de Triomphe, Paris',
      duration: '1.5 hours',
      lat: 48.8738,
      lng: 2.295,
      description: 'Napoleonic triumphal arch with panoramic rooftop terrace overlooking 12 avenues.',
      tips: 'Always use the pedestrian underpass.'
    },
    {
      title: 'Montmartre & Sacré-Cœur Basilica',
      venue_name: 'Basilique du Sacré-Cœur de Montmartre',
      neighborhood: '18th Arrondissement (Montmartre)',
      location: '35 Rue du Chevalier de la Barre, 75018 Paris',
      category: 'Spiritual & Bohemian Arts',
      search_query: 'Sacré-Cœur, Montmartre, Paris',
      duration: '3 hours',
      lat: 48.8867,
      lng: 2.3431,
      description: 'Hilltop white basilica surrounded by artists’ squares and cobbled lanes.',
      tips: 'Take the funicular up using a standard metro ticket.'
    },
    {
      title: 'Musée d’Orsay & Left Bank Promenade',
      venue_name: 'Musée d’Orsay',
      neighborhood: '7th Arrondissement (Left Bank)',
      location: '1 Rue de la Légion d’Honneur, 75007 Paris',
      category: 'Impressionist Art & Architecture',
      search_query: "Musée d'Orsay, Paris",
      duration: '2.5 hours',
      lat: 48.8599,
      lng: 2.3266,
      description: 'Beaux-Arts railway station showcasing Monet, Van Gogh, and Degas.',
      tips: 'Visit the 5th-floor clock window.'
    },
    {
      title: 'Sainte-Chapelle & Île de la Cité Historic Heart',
      venue_name: 'Sainte-Chapelle & Notre-Dame Parvis',
      neighborhood: 'Île de la Cité, 4th Arrondissement',
      location: '10 Bd du Palais, 75001 Paris',
      category: 'Gothic Architecture & Heritage',
      search_query: 'Sainte-Chapelle, Paris',
      duration: '2 hours',
      lat: 48.853,
      lng: 2.3499,
      description: '13th-century Gothic royal chapel with towering stained-glass lancets.',
      tips: 'Brightest stained glass light occurs midday.'
    },
    {
      title: 'Le Marais Historic Mansions & Place des Vosges',
      venue_name: 'Place des Vosges & Le Marais Historic Quarter',
      neighborhood: '4th Arrondissement (Le Marais)',
      location: 'Pl. des Vosges, 75004 Paris',
      category: 'Historic Quarters & Boutiques',
      search_query: 'Place des Vosges, Le Marais, Paris',
      duration: '2.5 hours',
      lat: 48.8554,
      lng: 2.3653,
      description: '1612 red-brick royal arcade square lined with galleries and cafés.',
      tips: 'Visit Victor Hugo’s preserved residence in the corner arcade.'
    },
    {
      title: 'Le Panthéon & Latin Quarter Academia Walk',
      venue_name: 'Le Panthéon',
      neighborhood: '5th Arrondissement (Latin Quarter)',
      location: 'Pl. du Panthéon, 75005 Paris',
      category: 'Neoclassical Monument & Crypt',
      search_query: 'Panthéon, Paris',
      duration: '2 hours',
      lat: 48.8462,
      lng: 2.3464,
      description: 'Neoclassical dome housing Foucault’s pendulum and crypt of French luminaries.',
      tips: 'Stroll down Rue Mouffetard nearby.'
    },
    {
      title: 'Palais Garnier National Opera House',
      venue_name: 'Opéra Garnier (Palais Garnier)',
      neighborhood: '9th Arrondissement (Opéra)',
      location: "Pl. de l'Opéra, 75009 Paris",
      category: 'Opera, Ballet & Grand Architecture',
      search_query: 'Palais Garnier, Paris',
      duration: '2 hours',
      lat: 48.8719,
      lng: 2.3316,
      description: '1875 Beaux-Arts opera house with grand marble staircase and Chagall ceiling.',
      tips: 'Self-guided entry works great on weekday mornings.'
    },
    {
      title: 'Centre Pompidou & Beaubourg Piazza',
      venue_name: 'Centre Pompidou',
      neighborhood: '4th Arrondissement (Beaubourg)',
      location: 'Place Georges-Pompidou, 75004 Paris',
      category: 'Modern & Contemporary Art',
      search_query: 'Centre Pompidou, Paris',
      duration: '2.5 hours',
      lat: 48.8606,
      lng: 2.3522,
      description: 'High-tech modern architecture and Europe’s premier modern art collection.',
      tips: 'Check Stravinsky Fountain right beside the plaza.'
    },
    {
      title: 'Catacombes de Paris Underground Ossuary',
      venue_name: 'Les Catacombes de Paris',
      neighborhood: '14th Arrondissement',
      location: '1 Av. du Colonel Henri Rol-Tanguy, 75014 Paris',
      category: 'Historical Subterranean Heritage',
      search_query: 'Catacombes de Paris, Paris',
      duration: '1.5 hours',
      lat: 48.8338,
      lng: 2.3324,
      description: 'Limestone tunnels 20 meters below Paris streets.',
      tips: 'Bring a light jacket; underground stays 14°C year-round.'
    },
    {
      title: 'Grand Palais & Pont Alexandre III',
      venue_name: 'Pont Alexandre III & Grand Palais',
      neighborhood: '8th Arrondissement',
      location: 'Pont Alexandre III, 75008 Paris',
      category: 'Historic Bridge & Beaux-Arts Monuments',
      search_query: 'Pont Alexandre III, Paris',
      duration: '1.5 hours',
      lat: 48.8639,
      lng: 2.3135,
      description: 'Gilded Art Nouveau bridge framing the Grand Palais and Eiffel Tower.',
      tips: 'Dusk photography spot overlooking the Seine.'
    },
    {
      title: 'Canal Saint-Martin Footbridges & Cafes',
      venue_name: 'Canal Saint-Martin Promenade',
      neighborhood: '10th Arrondissement',
      location: 'Quai de Valmy, 75010 Paris',
      category: 'Bohemian Waterways & Local Life',
      search_query: 'Canal Saint-Martin, Paris',
      duration: '2 hours',
      lat: 48.8715,
      lng: 2.3653,
      description: 'Tree-lined 19th-century canal with green iron footbridges and bakery cafés.',
      tips: 'Ideal spot for an informal canal-side bakery picnic.'
    },
    {
      title: 'Musée de l’Orangerie Monet Water Lilies',
      venue_name: "Musée de l'Orangerie",
      neighborhood: '1st Arrondissement (Tuileries)',
      location: 'Jardin des Tuileries, 75001 Paris',
      category: 'Impressionist Masterpieces',
      search_query: "Musée de l'Orangerie, Paris",
      duration: '1.5 hours',
      lat: 48.8638,
      lng: 2.3227,
      description: 'Custom oval rooms showcasing Claude Monet’s monumental Water Lilies murals.',
      tips: 'Book timed morning slot for peaceful viewing.'
    },
    {
      title: 'Seine River Sunset Cruise & Pont Neuf',
      venue_name: 'Vedettes du Pont Neuf',
      neighborhood: '1st Arrondissement (Île de la Cité)',
      location: 'Square du Vert-Galant, 75001 Paris',
      category: 'Scenic River Cruise & Monuments',
      search_query: 'Vedettes du Pont Neuf, Paris',
      duration: '1.5 hours',
      lat: 48.857,
      lng: 2.34,
      description: 'Evening Seine boat cruise gliding past illuminated UNESCO riverbanks.',
      tips: 'Board 30 minutes before sunset.'
    },
    {
      title: 'Jardin du Luxembourg & Medici Fountain',
      venue_name: 'Jardin du Luxembourg',
      neighborhood: '6th Arrondissement (Saint-Germain)',
      location: '75006 Paris, France',
      category: 'Royal Gardens',
      search_query: 'Jardin du Luxembourg, Paris',
      duration: '2 hours',
      lat: 48.8462,
      lng: 2.3372,
      description: '17th-century Medici Fountain, chestnut orchards, and octagonal Grand Bassin.',
      tips: 'Relax in iconic green armchairs around the basin.'
    },
    {
      title: 'Musée Rodin Sculpture Gardens & Hôtel Biron',
      venue_name: 'Musée Rodin',
      neighborhood: '7th Arrondissement (Invalides)',
      location: '77 Rue de Varenne, 75007 Paris',
      category: 'Sculpture & Gardens',
      search_query: 'Musée Rodin, Paris',
      duration: '2 hours',
      lat: 48.8553,
      lng: 2.3158,
      description: 'Monumental bronze sculptures including The Thinker amidst manicured rose gardens.',
      tips: 'Garden-only tickets let you explore outdoor bronzes.'
    },
    {
      title: 'Parc des Buttes-Chaumont Clifftop Belvedere',
      venue_name: 'Parc des Buttes-Chaumont',
      neighborhood: '19th Arrondissement (Belleville)',
      location: '1 Rue Botzaris, 75019 Paris',
      category: 'Nature & Skyline',
      search_query: 'Parc des Buttes-Chaumont, Paris',
      duration: '2 hours',
      lat: 48.8809,
      lng: 2.3828,
      description: 'Dramatic quarry park with suspension bridges, waterfalls, and clifftop temple.',
      tips: 'Great local sunset picnic overlook.'
    },
    {
      title: 'Palais-Royal Gardens & Buren Columns',
      venue_name: 'Domaine National du Palais-Royal',
      neighborhood: '1st Arrondissement',
      location: '8 Rue de Montpensier, 75001 Paris',
      category: 'Historic Arcades & Art',
      search_query: 'Palais-Royal, Paris',
      duration: '1.5 hours',
      lat: 48.8648,
      lng: 2.3376,
      description: 'Tranquil colonnaded courtyard behind the Louvre featuring striped Buren columns.',
      tips: 'Step through the Galerie Vivienne covered passage nearby.'
    },
    {
      title: 'Coulée Verte René-Dumont Elevated Park Walk',
      venue_name: 'Promenade Plantée (Coulée Verte)',
      neighborhood: '12th Arrondissement (Bastille)',
      location: '1 Coulée Verte René-Dumont, 75012 Paris',
      category: 'Elevated Viaduct Garden',
      search_query: 'Coulée Verte René-Dumont, Paris',
      duration: '1.5 hours',
      lat: 48.8482,
      lng: 2.3765,
      description: 'Converted 19th-century railway viaduct transformed into a leafy elevated walkway.',
      tips: 'Start near Bastille above Viaduc des Arts.'
    },
    {
      title: 'Rue Cler Market Street & Invalides Dome',
      venue_name: 'Rue Cler & Hôtel des Invalides',
      neighborhood: '7th Arrondissement',
      location: 'Rue Cler, 75007 Paris',
      category: 'Market Life & History',
      search_query: 'Rue Cler, Paris',
      duration: '2 hours',
      lat: 48.8565,
      lng: 2.3065,
      description: 'Pedestrian neighborhood market street beside the gilded dome of Les Invalides.',
      tips: 'Stop by artisanal cheese shops and bakeries along Rue Cler.'
    },
    {
      title: 'Musée Carnavalet History of Paris',
      venue_name: 'Musée Carnavalet',
      neighborhood: '3rd Arrondissement (Le Marais)',
      location: '23 Rue de Sévigné, 75003 Paris',
      category: 'City History & Architecture',
      search_query: 'Musée Carnavalet, Paris',
      duration: '2 hours',
      lat: 48.8573,
      lng: 2.3622,
      description: 'Paris’s oldest municipal museum set in two Renaissance mansions in Le Marais.',
      tips: 'Permanent collections are free to visit.'
    }
  ]
};

const CURATED_HOTELS = {
  tokyo: {
    budget: [
      {
        name: 'UNPLAN Kagurazaka',
        type: 'Design Boutique Hostel & Cafe',
        neighborhood: 'Kagurazaka, Shinjuku Ward',
        rating: '4.8 / 5',
        why_recommended: 'Stylish hostel with private pods and bunks in Tokyo’s charming Kagurazaka district.',
        lat: 35.7042,
        lng: 139.7369
      },
      {
        name: 'Nui. Hostel & Bar Lounge',
        type: 'Artisan Hostel & Riverfront Lounge',
        neighborhood: 'Kuramae, Taito Ward',
        rating: '4.8 / 5',
        why_recommended: 'Converted warehouse in craft-focused Kuramae with vibrant lobby cafe.',
        lat: 35.7048,
        lng: 139.7925
      }
    ],
    moderate: [
      {
        name: 'Hotel Gracery Shinjuku',
        type: 'Iconic Contemporary Hotel',
        neighborhood: 'Kabukicho, Shinjuku Ward',
        rating: '4.7 / 5',
        why_recommended: 'Central Shinjuku base steps from JR transit and evening dining alleys.',
        lat: 35.6953,
        lng: 139.7022
      },
      {
        name: 'The Gate Hotel Asakusa Kaminarimon by Hulic',
        type: 'Boutique Heritage Hotel',
        neighborhood: 'Asakusa, Taito Ward',
        rating: '4.8 / 5',
        why_recommended: '13th-floor terrace directly facing Tokyo Skytree and Senso-ji.',
        lat: 35.7118,
        lng: 139.7963
      }
    ],
    luxury: [
      {
        name: 'Aman Tokyo',
        type: '5-Star Ultra-Luxury Urban Sanctuary',
        neighborhood: 'Otemachi, Chiyoda Ward',
        rating: '4.9 / 5',
        why_recommended: 'Washi paper suites, basalt stone onsen baths, and panoramic imperial garden views.',
        lat: 35.6868,
        lng: 139.7645
      },
      {
        name: 'Hoshinoya Tokyo',
        type: '5-Star Luxury Ryokan Tower',
        neighborhood: 'Otemachi, Chiyoda Ward',
        rating: '4.9 / 5',
        why_recommended: '17-story modern ryokan with tatami floors and rooftop natural hot spring onsen.',
        lat: 35.6881,
        lng: 139.7658
      }
    ]
  },
  istanbul: {
    budget: [
      {
        name: 'Cheers Hostel',
        type: 'Boutique Hostel & Rooftop Guesthouse',
        neighborhood: 'Sultanahmet, Fatih',
        rating: '4.8 / 5',
        why_recommended: 'Rooftop terrace overlooking Hagia Sophia, walking distance to all Old City monuments.',
        lat: 41.0097,
        lng: 28.9772
      },
      {
        name: 'Antique Hostel & Guesthouse',
        type: 'Budget Guesthouse & Private Rooms',
        neighborhood: 'Cankurtaran, Sultanahmet',
        rating: '4.6 / 5',
        why_recommended: 'Private rooms and dorms a 5-minute walk from the Blue Mosque.',
        lat: 41.0048,
        lng: 28.9796
      }
    ],
    moderate: [
      {
        name: 'Sirkeci Mansion Hotel',
        type: 'Traditional Ottoman Boutique Hotel',
        neighborhood: 'Sirkeci, Fatih',
        rating: '4.9 / 5',
        why_recommended: 'Ottoman hospitality beside Gülhane Park with indoor hammam spa.',
        lat: 41.0135,
        lng: 28.9775
      },
      {
        name: 'Hotel Sultania Boutique Class',
        type: 'Heritage Ottoman Boutique Hotel',
        neighborhood: 'Sirkeci, Fatih',
        rating: '4.8 / 5',
        why_recommended: 'Hand-painted ceilings, Iznik tilework, and rooftop Bosphorus views.',
        lat: 41.013,
        lng: 28.9772
      }
    ],
    luxury: [
      {
        name: 'Çırağan Palace Kempinski Istanbul',
        type: '5-Star Imperial Ottoman Palace Hotel',
        neighborhood: 'Yıldız, Beşiktaş',
        rating: '4.9 / 5',
        why_recommended: 'Imperial palace directly on the Bosphorus with waterfront infinity pool.',
        lat: 41.0428,
        lng: 29.0163
      },
      {
        name: 'Four Seasons Hotel Istanbul at Sultanahmet',
        type: '5-Star Heritage Luxury Hotel',
        neighborhood: 'Sultanahmet, Fatih',
        rating: '4.9 / 5',
        why_recommended: 'Neoclassical landmark steps from Hagia Sophia enclosing a serene garden courtyard.',
        lat: 41.0075,
        lng: 28.9813
      }
    ]
  },
  paris: {
    budget: [
      {
        name: 'Generator Paris',
        type: 'Design Boutique Hostel & Rooftop Bar',
        neighborhood: '10th Arrondissement (Canal Saint-Martin)',
        rating: '4.7 / 5',
        why_recommended: 'Design hostel with private rooms and rooftop views toward Sacré-Cœur.',
        lat: 48.8783,
        lng: 2.3695
      },
      {
        name: 'The People Paris Marais',
        type: 'Eco-Design Boutique Hostel & Suites',
        neighborhood: '4th Arrondissement (Le Marais)',
        rating: '4.8 / 5',
        why_recommended: 'Modern rooms and pods within walking distance of the Seine and Île Saint-Louis.',
        lat: 48.8505,
        lng: 2.3642
      }
    ],
    moderate: [
      {
        name: 'Hotel Le Relais Saint-Germain',
        type: 'Authentic Left Bank Heritage Hotel',
        neighborhood: '6th Arrondissement (Saint-Germain-des-Prés)',
        rating: '4.9 / 5',
        why_recommended: '17th-century boutique hotel in the heart of Saint-Germain.',
        lat: 48.8523,
        lng: 2.3385
      },
      {
        name: 'Hotel Caron de Beaumarchais',
        type: '18th-Century Historical Boutique Hotel',
        neighborhood: '4th Arrondissement (Le Marais)',
        rating: '4.8 / 5',
        why_recommended: 'Intimate Parisian charm with exposed beams in central Le Marais.',
        lat: 48.8575,
        lng: 2.3571
      }
    ],
    luxury: [
      {
        name: 'Le Meurice - Dorchester Collection',
        type: '5-Star Historic Palace Hotel',
        neighborhood: '1st Arrondissement (Rue de Rivoli)',
        rating: '4.9 / 5',
        why_recommended: 'Historic palace hotel overlooking the Tuileries Garden since 1835.',
        lat: 48.8651,
        lng: 2.3298
      },
      {
        name: 'Hôtel de Crillon, A Rosewood Hotel',
        type: '5-Star Neoclassical Palace Hotel',
        neighborhood: '8th Arrondissement (Place de la Concorde)',
        rating: '4.9 / 5',
        why_recommended: 'Iconic 1758 neoclassical palace overlooking Place de la Concorde.',
        lat: 48.8675,
        lng: 2.3216
      }
    ]
  }
};

export function matchCuratedCityKey(destination) {
  const lower = (destination || '').toLowerCase();
  for (const key of ['tokyo', 'istanbul', 'paris']) {
    const regex = new RegExp(`(?<!\\w)${key}(?!\\w)`, 'i');
    if (regex.test(lower)) return key;
  }
  return null;
}

export function getCuratedLandmarks(destination) {
  const key = matchCuratedCityKey(destination);
  if (!key) return [];
  return EXTRA_CURATED_LANDMARKS[key] || [];
}

export function getCuratedHotelsByTier(destination) {
  const key = matchCuratedCityKey(destination);
  if (!key) return null;
  return CURATED_HOTELS[key] || null;
}

export function buildTemplateReservePool(destination, cityBase) {
  const shortCity = ((destination || 'Destination').split(',')[0] || 'Destination').trim();
  const hasBase = cityBase && Number.isFinite(cityBase.lat) && Number.isFinite(cityBase.lng);
  const offset = (dLat, dLng) => ({
    lat: hasBase ? Number((cityBase.lat + dLat).toFixed(5)) : null,
    lng: hasBase ? Number((cityBase.lng + dLng).toFixed(5)) : null
  });

  // Culturally neutral, non-overlapping reserve venues for extending uncataloged itineraries
  const templates = [
    [`Regional Conservatory & Botanical Walk in ${shortCity}`, `${shortCity} Conservatory Gardens`, 'Botanical Quarter', 'Nature & Botany', 0.007, -0.005],
    [`Science & Discovery Pavilion in ${shortCity}`, `${shortCity} Discovery Pavilion`, 'Science Quarter', 'Science & Culture', -0.007, 0.006],
    [`Textiles & Handicraft Heritage Gallery in ${shortCity}`, `${shortCity} Textiles Gallery`, 'Arts Quarter', 'Arts & Crafts', 0.005, 0.007],
    [`Old Town Gates & Heritage Streets of ${shortCity}`, `${shortCity} Heritage Streets`, 'Old Quarter', 'Historic Walk', -0.008, -0.003],
    [`Pottery & Ceramic Courtyard in ${shortCity}`, `${shortCity} Ceramic Courtyard`, 'Artisan Alley', 'Crafts & Design', 0.006, -0.007],
    [`Open-Air Sculpture & Civic Park in ${shortCity}`, `${shortCity} Sculpture Park`, 'Cultural Quarter', 'Arts & Nature', -0.005, -0.006],
    [`Hilltop Prospect & Sunset Viewpoint in ${shortCity}`, `${shortCity} Sunset Overlook`, 'Highland Ridge', 'Scenic Overlook', 0.008, 0.004],
    [`Clock Tower Square & Civic Promenade of ${shortCity}`, `${shortCity} Clock Tower Plaza`, 'Central Plaza', 'Architecture & Walk', -0.004, 0.008],
    [`Folk Heritage & Performing Arts House in ${shortCity}`, `${shortCity} Folk Arts House`, 'Heritage Quarter', 'Music & Culture', 0.007, 0.003],
    [`Morning Produce & Spice Arcade in ${shortCity}`, `${shortCity} Produce Arcade`, 'Market District', 'Local Food & Markets', -0.006, 0.002],
    [`Shaded Greenbelt Trail & Woods in ${shortCity}`, `${shortCity} Greenbelt Trail`, 'Greenbelt Park', 'Nature & Outdoors', 0.002, -0.008],
    [`Independent Crafts & Design Lane in ${shortCity}`, `${shortCity} Design Lane`, 'Craft District', 'Design & Culture', -0.003, 0.006],
    [`Town Reference Library & Reading Garden in ${shortCity}`, `${shortCity} Reference Library`, 'Civic Quarter', 'Learning & Heritage', 0.009, -0.002],
    [`Traditional Brassware & Spice Market in ${shortCity}`, `${shortCity} Brassware Market`, 'Bazaar District', 'Markets & Craft', -0.009, 0.004],
    [`Lakeside or Riverfront Walking Path in ${shortCity}`, `${shortCity} Waterfront Path`, 'Waterfront Area', 'Nature & Leisure', 0.003, 0.009],
    [`Neighborhood Street-Art & Heritage Walk in ${shortCity}`, `${shortCity} Mural Walk`, 'Eastside Quarter', 'Arts & Exploration', -0.002, -0.009],
    [`Local Tea Room & Evening Courtyard in ${shortCity}`, `${shortCity} Courtyard Tea House`, 'Central Square', 'Culinary & Tea', 0.005, -0.009],
    [`Community Sports & Recreation Grounds in ${shortCity}`, `${shortCity} Civic Grounds`, 'Parkside Avenue', 'Outdoors & Recreation', -0.008, 0.007],
    [`Sunrise Garden Loop & Flower Market in ${shortCity}`, `${shortCity} Flower Market`, 'Garden District', 'Local Morning Life', 0.008, -0.006],
    [`Evening Cultural Amphitheater & Plaza in ${shortCity}`, `${shortCity} Cultural Plaza`, 'Town Center', 'Evening Culture', -0.006, -0.008]
  ];

  return templates.map(([title, venue_name, neighborhood, category, dLat, dLng]) => {
    const pt = offset(dLat, dLng);
    return {
      title,
      venue_name,
      neighborhood,
      location: `${neighborhood}, ${shortCity}`,
      search_query: `${venue_name}, ${shortCity}`,
      duration: '2 hours',
      description: `Thematic local exploration centered around ${neighborhood} in ${shortCity}.`,
      tips: 'Check local opening hours and nearby transit connections ahead of arrival.',
      category,
      lat: pt.lat,
      lng: pt.lng
    };
  });
}
