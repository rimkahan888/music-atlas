// The expanded atlas: new territories and new artists, as compact rows.
// Track ids still come only from scripts/find-tracks.mjs; the track titles below are search candidates.
//
// Artist row:  id | Name | cluster | Genre, Genre | moods | energy lightness | blurb | Track; Track; Track; Track [| search name]
import type { Mood } from '../types/music.ts';

export const NEW_CLUSTERS = [
  { id: 'mpb', label: 'MPB & Tropicália', lightLabel: 'MPB & Tropicália' },
  { id: 'new-jazz', label: 'Spiritual & New Jazz', lightLabel: 'Spiritual & New Jazz' },
  { id: 'afro-groove', label: 'Afro & Desert Grooves', lightLabel: 'Afro & Desert Grooves' },
  { id: 'jazz-rap', label: 'Jazz Rap & Beats', lightLabel: 'Jazz Rap & Beats' },
  { id: 'neo-soul', label: 'Neo-Soul & R&B', lightLabel: 'Neo-Soul & R&B' },
  { id: 'ambient', label: 'Ambient & Modern Classical', lightLabel: 'Ambient & Piano' },
  { id: 'downtempo', label: 'Downtempo & Chillwave', lightLabel: 'Downtempo & Chillwave' },
  { id: 'folk', label: 'Folk & Songwriters', lightLabel: 'Folk & Songwriters' },
] as const;

const ARTISTS = `
# ── Jazz & Bossa (deeper)
chet-baker | Chet Baker | jazz-bossa | Cool Jazz, Vocal Jazz | jazzy late-night cozy | 2 3 | Muted trumpet and a fragile, half-whispered voice: cool jazz at its most tender. | My Funny Valentine; I Fall in Love Too Easily; Almost Blue; Like Someone in Love
astrud-gilberto | Astrud Gilberto | jazz-bossa | Bossa Nova | sunny jazzy dreamy | 2 5 | The cool, unadorned voice that became the sound of bossa nova abroad. | Agua de Beber; Once I Loved; Fly Me to the Moon; The Shadow of Your Smile
tom-jobim | Antônio Carlos Jobim | jazz-bossa | Bossa Nova, MPB | jazzy sunny cozy | 2 4 | The composer behind bossa nova's standards: gentle piano and endless melody. | Wave; Stone Flower; Corcovado; Desafinado
melody-gardot | Melody Gardot | jazz-bossa | Vocal Jazz, Bossa Nova | jazzy late-night dreamy | 2 3 | Smoky, slow-burning jazz songs with a Parisian-Brazilian lilt. | Baby I'm a Fool; Who Will Comfort Me; Les Etoiles; Your Heart Is as Black as Night
stacey-kent | Stacey Kent | jazz-bossa | Vocal Jazz | jazzy cozy sunny | 2 4 | Clear, gentle vocal jazz that slips between English, French and Portuguese. | So Nice; The Ice Hotel; Corcovado; Waiter, Oh Waiter
samara-joy | Samara Joy | jazz-bossa | Vocal Jazz | jazzy cozy nostalgic | 2 3 | A rich young jazz voice singing the standards like they were written yesterday. | Can't Get Out of This Mood; Guess Who I Saw Today; Linger Awhile; Misty
diana-krall | Diana Krall | jazz-bossa | Vocal Jazz, Jazz Piano | jazzy late-night cozy | 2 3 | Low, husky vocals and swinging piano for after-hours listening. | The Look of Love; Peel Me a Grape; Temptation; Fly Me to the Moon
madeleine-peyroux | Madeleine Peyroux | jazz-bossa | Vocal Jazz, Jazz-Blues | jazzy cozy nostalgic | 2 3 | A Billie Holiday-tinged voice over unhurried, dusty jazz-blues. | Dance Me to the End of Love; Don't Wait Too Long; J'ai Deux Amours; Careless Love

# ── Instrumental Groove (deeper)
vulfpeck | Vulfpeck | instrumental-groove | Minimal Funk | upbeat sunny instrumental | 4 5 | Tight, tongue-in-cheek minimal funk built around a bass line you can hum. | Dean Town; Back Pocket; 1612; Animal Spirits
cory-wong | Cory Wong | instrumental-groove | Funk, Guitar Instrumental | upbeat sunny instrumental | 4 5 | Razor-clean rhythm-guitar funk, bright as noon. | Golden; Lunchtime; Assassin; Massive
mildlife | Mildlife | instrumental-groove | Jazz-Funk, Psychedelic | instrumental dreamy upbeat | 3 4 | A Melbourne quartet stretching cosmic jazz-funk into long, sunlit grooves. | The Magnificent Moon; Automatic; Vapour; Rare Air
glass-beams | Glass Beams | instrumental-groove | Psychedelic, Raga Funk | instrumental late-night dreamy | 2 3 | Masked trio weaving Indian-tinged guitar into hypnotic slow funk. | Mahal; Taurus; Orb; Black Sand
el-michels-affair | El Michels Affair | instrumental-groove | Cinematic Soul, Funk | instrumental late-night nostalgic | 3 3 | Dusty, cinematic soul-funk built for sampling and slow drives. | Glaciers of Ice; Unathi; Murkit Gem; Detroit Twice
surprise-chef | Surprise Chef | instrumental-groove | Instrumental Soul | instrumental cozy late-night | 2 3 | Melbourne five-piece making warm, patient instrumental soul. | Velodrome; Iconography; Daylight Savings; Leaving Brunswick
budos-band | The Budos Band | instrumental-groove | Afro-Soul, Instrumental Funk | instrumental upbeat late-night | 4 2 | Brassy, menacing Staten Island instrumental soul with Ethiopian shadows. | Up from the South; Chicago Falcon; Black Venom; Unbroken Unshaven
kiefer | Kiefer | instrumental-groove | Jazz Beats, Jazz Piano | instrumental jazzy cozy | 2 4 | Jazz piano chords chopped into warm, head-nodding beats. | Bridges; Curiosity; Happysad; Golden Wings

# ── City Pop (deeper)
mariya-takeuchi | Mariya Takeuchi | city-pop | City Pop | nostalgic sunny upbeat | 3 5 | The voice of Plastic Love, city pop's glittering late-night anthem. | Plastic Love; September; Yume no Tsuzuki; Fushigi na Peach Pie
taeko-ohnuki | Taeko Ohnuki | city-pop | City Pop, Art Pop | nostalgic dreamy sunny | 3 4 | Elegant, airy city pop with a soft European streak. | Tokai; Summer Connection; 4:00 A.M.; Kusuri wo Takusan
haruomi-hosono | Haruomi Hosono | city-pop | Exotica, Folk Rock | dreamy nostalgic cozy | 2 4 | Gentle Tokyo folk and tropical exotica from Japan's quiet pop pioneer. | Sports Men; Honey Moon; Hana Ni Natte; Fuyu Goe
anri | Anri | city-pop | City Pop | sunny upbeat nostalgic | 4 5 | Sun-drenched 80s city pop made for coastal drives. | Last Summer Whisper; Remember Summer Days; Windy Summer; Cat's Eye
miki-matsubara | Miki Matsubara | city-pop | City Pop | nostalgic late-night upbeat | 3 4 | Glamorous late-70s city pop, rediscovered by a new generation. | Mayonaka no Door; Neat na Gogo Sanji; Cupid; Hold Me Tight
ymo | Yellow Magic Orchestra | city-pop | Synth-Pop, Electronic | upbeat nostalgic instrumental | 4 4 | Hosono, Sakamoto and Takahashi's playful synth-pop that taught the world to love Japanese electronics. | Rydeen; Behind the Mask; Firecracker; Tong Poo
fishmans | Fishmans | city-pop | Dub Pop, Dream Pop | dreamy late-night cozy | 2 3 | Floating, dub-soaked Tokyo dream pop: long songs that drift like weather. | Long Season; Night Cruising; Baby Blue; Weather Report
suchmos | Suchmos | city-pop | Acid Jazz, Neo City Pop | late-night upbeat jazzy | 3 3 | A Yokohama band reviving acid-jazz cool for a new Tokyo night. | Stay Tune; Mint; Pinkvibes; Gaga
gen-hoshino | Gen Hoshino | city-pop | J-Pop, Soul Pop | upbeat sunny nostalgic | 4 5 | Bright, soul-loving J-pop with a city pop heartbeat. | Koi; Week End; Sun; Idea

# ── Retro Soul (deeper)
bill-withers | Bill Withers | retro-soul | Soul, Folk Soul | cozy sunny nostalgic | 2 4 | Plainspoken, warm-hearted soul songs that feel like old friends. | Lovely Day; Ain't No Sunshine; Lean on Me; Grandma's Hands
curtis-mayfield | Curtis Mayfield | retro-soul | Soul, Funk | upbeat nostalgic late-night | 3 3 | Falsetto, strings and wah-wah: socially minded 70s soul. | Move On Up; Pusherman; Superfly; The Makings of You
al-green | Al Green | retro-soul | Soul | cozy late-night nostalgic | 2 4 | Silky Memphis soul, tender and slow. | Let's Stay Together; Love and Happiness; Tired of Being Alone; I'm Still in Love with You
marvin-gaye | Marvin Gaye | retro-soul | Soul, Motown | late-night nostalgic cozy | 3 3 | Velvet Motown soul that grew into lush, searching records. | What's Going On; Inner City Blues; Mercy Mercy Me; I Want You
amy-winehouse | Amy Winehouse | retro-soul | Retro Soul, Jazz | late-night jazzy nostalgic | 3 2 | A jazz singer's phrasing over 60s girl-group soul. | Back to Black; Valerie; Tears Dry on Their Own; Rehab
charles-bradley | Charles Bradley | retro-soul | Soul | nostalgic late-night cozy | 3 2 | Raw, aching soul from a late-blooming "Screaming Eagle". | Changes; The World (Is Going Up in Flames); Strictly Reserved for You; Ain't It a Sin
durand-jones | Durand Jones & The Indications | retro-soul | Sweet Soul | cozy nostalgic sunny | 3 4 | Falsetto-led sweet soul straight off early-70s Chicago radio. | Is It Any Wonder?; Morning in America; Love Will Work It Out; Witchoo
black-pumas | Black Pumas | retro-soul | Psychedelic Soul | late-night upbeat nostalgic | 3 3 | An Austin duo blending gospel-soul vocals with dusty psychedelic grooves. | Colors; Fire; Black Moon Rising; More Than a Love Song
thee-sacred-souls | Thee Sacred Souls | retro-soul | Sweet Soul | cozy late-night nostalgic | 2 4 | A San Diego trio making slow-dance sweet soul with real tenderness. | Can I Call You Rose?; Will I See You Again?; Easier Said Than Done; Weak for Your Love

# ── French Nu-Disco (deeper)
daft-punk | Daft Punk | french-disco | French House, Disco | upbeat sunny nostalgic | 5 4 | The robots who turned filtered disco into French touch and back again. | Digital Love; Something About Us; Get Lucky; Instant Crush
breakbot | Breakbot | french-disco | Nu-Disco, French Touch | upbeat sunny nostalgic | 4 5 | Glossy, falsetto-led boogie with a cartoon smile. | Baby I'm Yours; Fantasy; Get Lost; Another You
lewis-ofman | Lewis OfMan | french-disco | French Pop, Synth-Pop | sunny dreamy upbeat | 3 5 | Breezy, home-made French synth pop that sounds like summer in Paris. | Attitude; Flash; Je Sais Pas; Sorry Si
sebastien-tellier | Sébastien Tellier | french-disco | French Pop, Electronic | dreamy late-night nostalgic | 2 3 | Velvety, cinematic French pop, romantic and a little absurd. | La Ritournelle; Divine; L'amour et la violence; Roche
la-femme | La Femme | french-disco | French Pop, Psych Surf | upbeat nostalgic dreamy | 4 3 | Parisian surf-psych and cold-wave pop with a mischievous grin. | Sur la planche; Où va le monde; Packshot; Elle ne t'aime pas
justice | Justice | french-disco | French House, Electro | upbeat late-night | 5 3 | Distorted, stadium-sized disco from the Ed Banger crew. | D.A.N.C.E.; Genesis; Randy; Safe and Sound
christine-queens | Christine and the Queens | french-disco | Synth-Pop, French Pop | upbeat late-night dreamy | 3 3 | Elegant, dance-led French synth pop with an 80s heart. | Tilted; Christine; Girlfriend; Saint Claude
kavinsky | Kavinsky | french-disco | Synthwave, French Touch | late-night nostalgic upbeat | 4 2 | Neon night-drive synthwave, born of French touch. | Nightcall; Roadgame; Odd Look; Renegade

# ── Dreamy Indie (deeper)
beach-house | Beach House | dreamy-indie | Dream Pop | dreamy late-night | 2 3 | Slow, shimmering organ-and-guitar dream pop, hazy as a summer night. | Space Song; Myth; Silver Soul; Take Care
alvvays | Alvvays | dreamy-indie | Indie Pop, Jangle Pop | dreamy nostalgic sunny | 3 4 | Toronto jangle pop with big-hearted melodies under a fuzz of reverb. | Archie, Marry Me; Dreams Tonite; Belinda Says; In Undertow
japanese-breakfast | Japanese Breakfast | dreamy-indie | Indie Pop, Dream Pop | dreamy sunny upbeat | 3 4 | Michelle Zauner's lush, joyful indie pop. | Be Sweet; Everybody Wants to Love You; Road Head; Kokomo, IN
mitski | Mitski | dreamy-indie | Indie Rock, Art Pop | late-night dreamy nostalgic | 3 2 | Precise, devastating indie songs that swing from whisper to roar. | Nobody; My Love Mine All Mine; Washing Machine Heart; Your Best American Girl
cigarettes-after-sex | Cigarettes After Sex | dreamy-indie | Dream Pop, Slowcore | dreamy late-night | 1 3 | Hushed, slow-motion dream pop for 3 a.m. | Apocalypse; Sweet; K.; Nothing's Gonna Hurt You Baby
boy-pablo | boy pablo | dreamy-indie | Bedroom Pop, Indie Pop | sunny dreamy upbeat | 3 5 | Norwegian bedroom pop: jangly guitars and lovesick grins. | Everytime; Feeling Lonely; Losing You; Hey Girl
rex-orange-county | Rex Orange County | dreamy-indie | Bedroom Pop, Soul Pop | sunny cozy upbeat | 3 5 | Jazz-chorded bedroom pop with a big, open heart. | Loving Is Easy; Best Friend; Pluto Projector; Sunflower
mazzy-star | Mazzy Star | dreamy-indie | Dream Pop, Slowcore | dreamy late-night nostalgic | 1 3 | Hope Sandoval's drowsy voice over slow, sun-faded psychedelia. | Fade Into You; Into Dust; Look On Down from the Bridge; Halah
cocteau-twins | Cocteau Twins | dreamy-indie | Dream Pop, Ethereal Wave | dreamy nostalgic | 2 3 | Glistening guitars and Liz Fraser's wordless soprano: dream pop's source. | Heaven or Las Vegas; Cherry-Coloured Funk; Lorelei; Pearly-Dewdrops' Drops

# ── MPB & Tropicália (new)
caetano-veloso | Caetano Veloso | mpb | MPB, Tropicália | sunny dreamy nostalgic | 2 4 | Tropicália's poet: a tender voice and restless ideas. | Coração Vagabundo; Leãozinho; Sozinho; Alegria, Alegria
gilberto-gil | Gilberto Gil | mpb | MPB, Tropicália | sunny upbeat | 3 5 | Joyful, groove-rooted Brazilian song from a Tropicália founder. | Palco; Aquele Abraço; Expresso 2222; Andar com Fé
jorge-ben-jor | Jorge Ben Jor | mpb | Samba-Rock, MPB | sunny upbeat | 4 5 | Samba-rock swing and endless good cheer. | Mas Que Nada; Taj Mahal; Ponta de Lança Africano; País Tropical
marcos-valle | Marcos Valle | mpb | MPB, Brazilian Boogie | sunny upbeat nostalgic | 3 5 | A bossa nova songsmith who drifted into sunny Brazilian boogie. | Estrelar; Samba de Verão; Os Grilos; Não Tem Nada Não
tim-maia | Tim Maia | mpb | Brazilian Soul, Funk | upbeat sunny | 4 4 | Brazil's soul titan: big horns and a bigger voice. | Ela Partiu; Do Leme ao Pontal; Gostava Tanto de Você; Primavera
gal-costa | Gal Costa | mpb | MPB, Tropicália | sunny dreamy | 3 4 | A crystalline voice at the centre of Tropicália. | Baby; Vapor Barato; Meu Nome é Gal; Força Estranha
os-mutantes | Os Mutantes | mpb | Tropicália, Psych Rock | upbeat dreamy nostalgic | 4 4 | São Paulo's wild, witty psych-rock pranksters. | A Minha Menina; Panis et Circenses; Bat Macumba; Ando Meio Desligado
elis-regina | Elis Regina | mpb | MPB | jazzy cozy nostalgic | 2 4 | The most celebrated voice of MPB. | Águas de Março; Como Nossos Pais; O Bêbado e a Equilibrista; Madalena
milton-nascimento | Milton Nascimento | mpb | MPB, Clube da Esquina | dreamy cozy | 2 3 | A soaring, mountain-air voice from Minas Gerais. | Cais; Travessia; Clube da Esquina Nº 2; Tudo Que Você Podia Ser
azymuth | Azymuth | mpb | Brazilian Jazz-Funk | instrumental sunny upbeat | 3 4 | A Rio trio of "samba doido": space-age jazz-funk. | Jazz Carnival; Linha do Horizonte; Melô da Cuíca; Fly Over the Horizon
ceu | Céu | mpb | Nova MPB | dreamy sunny cozy | 2 4 | A São Paulo singer mixing MPB with dub and soft electronics. | Malemolência; Lenda; Cangote; Perfume do Invisível
seu-jorge | Seu Jorge | mpb | Samba, MPB | sunny cozy | 3 4 | Easygoing samba-soul and acoustic Bowie covers. | Burguesinha; Carolina; Mina do Condomínio; Life on Mars?
bebel-gilberto | Bebel Gilberto | mpb | Bossa Nova, Electronica | dreamy late-night cozy | 2 4 | Bossa nova reborn in soft electronic lounge light. | Tanto Tempo; Samba da Benção; So Nice; Simplesmente
arthur-verocai | Arthur Verocai | mpb | Brazilian Soul, Orchestral | instrumental dreamy nostalgic | 2 3 | A cult 1972 record of lush strings and Brazilian soul. | Na Boca do Sol; Caboclo; Pelas Sombras; Sylvia

# ── Spiritual & New Jazz (new)
kamasi-washington | Kamasi Washington | new-jazz | Spiritual Jazz | jazzy upbeat | 4 3 | Epic, choir-backed spiritual jazz from Los Angeles. | Truth; Fists of Fury; The Rhythm Changes; Street Fighter Mas
alice-coltrane | Alice Coltrane | new-jazz | Spiritual Jazz | jazzy dreamy | 2 3 | Harp, organ and devotion: cosmic spiritual jazz. | Journey in Satchidananda; Turiya and Ramakrishna; Blue Nile; Ptah, the El Daoud
pharoah-sanders | Pharoah Sanders | new-jazz | Spiritual Jazz | jazzy dreamy | 3 3 | A searching tenor sax, from ecstatic to serene. | The Creator Has a Master Plan; You've Got to Have Freedom; Love Is Everywhere; Harvest Time
yussef-dayes | Yussef Dayes | new-jazz | London Jazz | jazzy upbeat | 4 3 | A South London drummer driving jazz with hip-hop and broken-beat pulse. | Black Classical Music; Rust; Turquoise Galaxy; Raisins Under the Sun
nubya-garcia | Nubya Garcia | new-jazz | London Jazz | jazzy upbeat | 3 3 | Warm, dub-inflected tenor sax at the heart of London's jazz scene. | Source; Pace; Lost Kingdoms; Solstice
ezra-collective | Ezra Collective | new-jazz | London Jazz, Afrobeat | upbeat jazzy sunny | 4 4 | Party jazz: Afrobeat, grime and Latin in one band. | Victory Dance; Ego Killah; Life Goes On; No One's Watching Me
alfa-mist | Alfa Mist | new-jazz | Jazz, Hip-Hop | jazzy late-night cozy | 2 3 | A self-taught keys player blending jazz with hip-hop introspection. | Keep On; Breathe; Closer; Mulago
makaya-mccraven | Makaya McCraven | new-jazz | Jazz, Beat Music | jazzy instrumental | 3 3 | The "beat scientist" who edits live jazz sessions into new grooves. | Seventh String; Autumn in Paris; In These Times; This Place That Place
robert-glasper | Robert Glasper | new-jazz | Jazz, Neo-Soul | jazzy late-night | 2 3 | A pianist fusing jazz harmony with neo-soul and hip-hop. | Afro Blue; Let It Ride; Gonna Be Alright; Better Than I Imagined
esperanza-spalding | Esperanza Spalding | new-jazz | Jazz | jazzy sunny | 3 4 | A bassist-singer with a playful, virtuosic jazz voice. | I Know You Know; Black Gold; Little Fly; Precious
gogo-penguin | GoGo Penguin | new-jazz | Jazz Trio, Electronic | instrumental | 3 3 | A Manchester piano trio playing jazz with electronic precision. | Hopopono; Murmuration; Kora; Raven
snarky-puppy | Snarky Puppy | new-jazz | Jazz Fusion | upbeat instrumental | 4 4 | A big, joyful jazz-fusion collective. | Lingus; What About Me?; Shofukan; Thing of Gold
herbie-hancock | Herbie Hancock | new-jazz | Jazz, Jazz-Funk | jazzy upbeat | 4 3 | From Blue Note cool to funk-lab grooves. | Watermelon Man; Cantaloupe Island; Chameleon; Maiden Voyage
butcher-brown | Butcher Brown | new-jazz | Jazz-Funk, Hip-Hop | upbeat jazzy | 4 4 | A Richmond band mixing jazz chops with funk and hip-hop swagger. | Unlimited; Liquid Love; Bebop; Tidal Wave

# ── Afro & Desert Grooves (new)
fela-kuti | Fela Kuti | afro-groove | Afrobeat | upbeat | 5 3 | The inventor of Afrobeat: long, horn-driven, defiant grooves. | Water No Get Enemy; Zombie; Lady; Shakara
ebo-taylor | Ebo Taylor | afro-groove | Highlife, Afrobeat | upbeat sunny | 4 4 | A Ghanaian highlife guitarist turning funk into something joyous. | Love and Death; Heaven; Atwer Abroba; Yaa Amponsah
mulatu-astatke | Mulatu Astatke | afro-groove | Ethio-Jazz | instrumental late-night jazzy | 2 2 | The father of Ethio-jazz: smoky vibraphone and modal brass. | Yègellé Tezeta; Tezeta; Yekermo Sew; Netsanet
ali-farka-toure | Ali Farka Touré | afro-groove | Desert Blues | cozy dreamy | 2 3 | A Malian guitarist whose hypnotic blues loops back to the Niger river. | Diaraby; Savane; Ai Du; Soukora
tinariwen | Tinariwen | afro-groove | Desert Blues, Tuareg Rock | late-night dreamy | 3 2 | Tuareg guitar rebels playing trance-like desert blues. | Tenere Taqqim Tossam; Cler Achel; Amassakoul 'n' Ténéré; Imidiwan Ahi Sigdim
bombino | Bombino | afro-groove | Tuareg Rock | upbeat dreamy | 4 3 | Fiery, fluid Tuareg guitar from Niger. | Akhar Zaman; Imuhar; Tamiditine; Azamane Tiliade
altin-gun | Altın Gün | afro-groove | Anatolian Psych | upbeat dreamy nostalgic | 4 4 | A Dutch-Turkish band giving Anatolian folk songs a psychedelic groove. | Goca Dünya; Yüce Dağ Başında; Bir Of Çeksem; Ordunun Dereleri
mdou-moctar | Mdou Moctar | afro-groove | Tuareg Rock, Psych | upbeat | 5 3 | Left-handed guitar heroics from the Sahara. | Tala Tannam; Afrique Victime; Chismiten; Imouhar
orchestra-baobab | Orchestra Baobab | afro-groove | Afro-Cuban, Mbalax | sunny cozy | 3 4 | Dakar's Afro-Cuban dance band: easy, swaying guitars. | Utrus Horas; Bul Ma Miin; Coumba; Jiin Ma Jiin
tony-allen | Tony Allen | afro-groove | Afrobeat | upbeat instrumental | 4 3 | Afrobeat's drummer, whose loose, rolling patterns powered Fela. | Asiko; Moving On; Go Back; Woman to Man
antibalas | Antibalas | afro-groove | Afrobeat | upbeat | 5 3 | A Brooklyn big band carrying Afrobeat's horn-led fire. | Dirty Money; Gold Rush; Fight Am Finish; Hook & Crook
william-onyeabor | William Onyeabor | afro-groove | Afro-Funk, Synth | upbeat nostalgic | 4 4 | Enigmatic Nigerian synth-funk, years ahead of its time. | Atomic Bomb; Fantastic Man; When the Going Is Smooth & Good; Body and Soul
songhoy-blues | Songhoy Blues | afro-groove | Desert Rock | upbeat | 4 4 | A Malian band rocking desert blues with garage-band swagger. | Soubour; Al Hassidi Terei; Bamako; Badji
kokoroko | Kokoroko | afro-groove | Afrobeat, London Jazz | sunny jazzy cozy | 3 4 | A London collective where Afrobeat horns meet warm, lilting jazz. | Abusey Junction; Something's Going On; We Give Thanks; Tojo

# ── Jazz Rap & Beats (new)
tribe-called-quest | A Tribe Called Quest | jazz-rap | Jazz Rap | jazzy upbeat nostalgic | 3 4 | Upright bass, Rhodes loops and easy flows: jazz rap's blueprint. | Electric Relaxation; Can I Kick It?; Award Tour; Check the Rhime
j-dilla | J Dilla | jazz-rap | Instrumental Hip-Hop | instrumental late-night nostalgic | 2 3 | Off-kilter, swung drums and soul chops that rewired beat-making. | Don't Cry; Last Donut of the Night; So Far to Go; Workinonit
madlib | Madlib | jazz-rap | Instrumental Hip-Hop, Jazz | instrumental late-night jazzy | 2 3 | Crate-digger beats and Blue Note flips from hip-hop's restless producer. | Slim's Return; Stepping Into Tomorrow; Distant Land; Footprints
mf-doom | MF DOOM | jazz-rap | Abstract Hip-Hop | late-night nostalgic | 3 3 | Masked-villain rhymes over cartoon samples and dusty loops. | Doomsday; Rhymes Like Dimes; One Beer; Hoe Cakes
digable-planets | Digable Planets | jazz-rap | Jazz Rap | jazzy cozy nostalgic | 2 4 | Cool, bebop-sampling Brooklyn jazz rap. | Rebirth of Slick; Where I'm From; Nickel Bags; 9th Wonder
de-la-soul | De La Soul | jazz-rap | Alternative Hip-Hop | sunny upbeat nostalgic | 3 5 | Daisy-age hip-hop: playful, warm and sample-rich. | Eye Know; Me Myself and I; Ring Ring Ring; Stakes Is High
common | Common | jazz-rap | Conscious Hip-Hop | jazzy cozy | 3 3 | A Chicago storyteller rhyming over soulful, jazz-tinged beats. | The Light; I Used to Love H.E.R.; Go!; Love Is...
pharcyde | The Pharcyde | jazz-rap | Alternative Hip-Hop | sunny upbeat nostalgic | 3 4 | Goofy, jazz-laced LA hip-hop with a melancholy streak. | Passin' Me By; Runnin'; Drop; She Said
mos-def | Mos Def | jazz-rap | Conscious Hip-Hop | jazzy cozy nostalgic | 3 3 | A Brooklyn poet-rapper with a soul singer's ear. | Ms. Fat Booty; Umi Says; Mathematics; Auditorium
mndsgn | Mndsgn | jazz-rap | Beats, Psychedelic Soul | instrumental dreamy late-night | 2 4 | Woozy, synth-soaked Stones Throw beats. | Camelblues; Rare Pleasure; Abyss; Use Ur Hands
knxwledge | Knxwledge | jazz-rap | Beats | instrumental late-night | 2 3 | Endless short loops of chopped soul: the beat-tape ethic in person. | Learnfromit; Itkanbe[sonice]; Don'tlietome; Bethere
dj-okawari | DJ Okawari | jazz-rap | Jazzhop, Piano Beats | instrumental cozy dreamy | 2 4 | Gentle piano-led jazzhop from Japan, a close cousin of Nujabes. | Flower Dance; Luv Letter; Kaleidoscope; Bluebird
shing02 | Shing02 | jazz-rap | Japanese Hip-Hop | jazzy late-night | 3 3 | The voice of Nujabes' Luv(sic) series: thoughtful, bilingual rhymes. | Battlecry; Luv(sic) pt3; Lyrical Commission; Luv(sic) pt2
tomppabeats | Tomppabeats | jazz-rap | Lo-fi Hip-Hop | instrumental cozy dreamy | 1 4 | Bite-sized, nostalgic lo-fi loops from the study-playlist era. | Monday Loop; You're Cute; Will You Remember Me; Fuzzy Memories

# ── Neo-Soul & R&B (new)
dangelo | D'Angelo | neo-soul | Neo-Soul | late-night jazzy cozy | 2 2 | Behind-the-beat grooves and layered falsetto that defined neo-soul. | Untitled (How Does It Feel); Brown Sugar; Really Love; Lady
erykah-badu | Erykah Badu | neo-soul | Neo-Soul | jazzy late-night cozy | 2 3 | Jazz-steeped, mystic neo-soul from the genre's queen. | On & On; Tyrone; Next Lifetime; Bag Lady
jill-scott | Jill Scott | neo-soul | Neo-Soul | cozy sunny jazzy | 2 4 | Philly neo-soul: spoken-word warmth and a smile in every line. | A Long Walk; Golden; He Loves Me; Getting in the Way
lauryn-hill | Lauryn Hill | neo-soul | Neo-Soul, Hip-Hop Soul | nostalgic cozy upbeat | 3 3 | Rap, soul and doo-wop folded into one landmark record. | Doo Wop (That Thing); Ex-Factor; Everything Is Everything; To Zion
daniel-caesar | Daniel Caesar | neo-soul | R&B, Gospel Soul | late-night dreamy cozy | 2 3 | Hushed, gospel-tinged R&B ballads. | Get You; Best Part; Japanese Denim; Blessed
her | H.E.R. | neo-soul | R&B | late-night cozy | 2 3 | Guitar-led, low-lit R&B with a soft, steady voice. | Focus; Slide; Damage; Hard Place
jordan-rakei | Jordan Rakei | neo-soul | Neo-Soul, Jazz Soul | late-night dreamy jazzy | 2 3 | Introspective, silky neo-soul from London via Brisbane. | Talk to Me; Mind's Eye; Wildfire; Eye to Eye
hiatus-kaiyote | Hiatus Kaiyote | neo-soul | Future Soul, Jazz | jazzy upbeat dreamy | 3 3 | Melbourne future soul: twisting rhythms and Nai Palm's elastic voice. | Nakamarra; Building a Ladder; Red Room; Get Sun
moonchild | Moonchild | neo-soul | Neo-Soul | cozy dreamy jazzy | 2 4 | Feather-light neo-soul with woodwinds and soft keys. | The Truth; Cure; Too Much to Ask; Run Away
snoh-aalegra | Snoh Aalegra | neo-soul | R&B, Soul | late-night dreamy | 2 3 | Cinematic, string-washed slow-burn soul. | I Want You Around; Find Someone Like You; Whoa; Do 4 Love
giveon | Giveon | neo-soul | R&B | late-night cozy | 2 3 | A rich baritone singing old-soul R&B heartbreak. | Heartbreak Anniversary; Like I Want You; For Tonight; Still Your Best
steve-lacy | Steve Lacy | neo-soul | Alt R&B, Bedroom Funk | sunny dreamy upbeat | 3 4 | Lo-fi bedroom funk and wobbly R&B guitar. | Dark Red; Bad Habit; Some; C U Girl
solange | Solange | neo-soul | Alt R&B, Art Soul | dreamy late-night cozy | 2 3 | Minimal, meditative art-soul. | Cranes in the Sky; Don't Touch My Hair; Losing You; Binz
masego | Masego | neo-soul | Jazz R&B | jazzy upbeat late-night | 3 4 | Saxophone-wielding "trap house jazz" with a crooner's charm. | Tadow; Navajo; Queen Tings; Mystery Lady

# ── Ambient & Modern Classical (new)
brian-eno | Brian Eno | ambient | Ambient | dreamy instrumental | 1 3 | The man who named ambient: music as quiet as it is interesting. | An Ending (Ascent); 1/1; By This River; Deep Blue Day
nils-frahm | Nils Frahm | ambient | Modern Classical | instrumental dreamy late-night | 2 3 | Felt piano, tape loops and synths, close enough to hear the hammers. | Says; Ambre; Sunson; Familiar
olafur-arnalds | Ólafur Arnalds | ambient | Modern Classical | instrumental dreamy | 1 3 | Icelandic piano and strings over a soft electronic pulse. | Saman; Near Light; Ljósið; Tomorrow's Song
max-richter | Max Richter | ambient | Modern Classical | instrumental dreamy nostalgic | 1 3 | Aching post-minimal strings and piano. | On the Nature of Daylight; Dream 3; Vladimir's Blues; Spring 1
ryuichi-sakamoto | Ryuichi Sakamoto | ambient | Modern Classical, Electronic | instrumental dreamy nostalgic | 1 3 | Piano elegies and electronic poetry from a YMO founder. | Merry Christmas Mr. Lawrence; Energy Flow; Aqua; Rain
hiroshi-yoshimura | Hiroshi Yoshimura | ambient | Kankyō Ongaku | instrumental dreamy cozy | 1 4 | Japanese environmental music: soft, dewy synth miniatures. | Blink; Creek; Wet Land; Green
midori-takada | Midori Takada | ambient | Minimalism, Ambient | instrumental dreamy | 1 3 | Marimba and percussion meditations from a cult 80s minimalist record. | Mr. Henri Rousseau's Dream; Crossing; Trinity; Through the Looking Glass
joep-beving | Joep Beving | ambient | Solo Piano | instrumental cozy dreamy | 1 3 | Gentle, hushed solo piano for slow evenings. | Sleeping Lotus; Ab Ovo; Hanging D; Midwayer
hania-rani | Hania Rani | ambient | Modern Classical | instrumental dreamy | 2 3 | A Polish pianist pairing luminous piano with soft voice and synths. | Eden; Leaving; Glass; Buka
harold-budd | Harold Budd | ambient | Ambient, Piano | instrumental dreamy late-night | 1 3 | Soft-pedal piano drifting in reverb. | The Room; Olancha Farewell; Wanderer; Bismillahi 'Rrahman 'Rrahim
kiasmos | Kiasmos | ambient | Minimal Electronic | instrumental late-night dreamy | 2 3 | Piano-laced minimal techno from Ólafur Arnalds and Janus Rasmussen. | Blurred; Looped; Bound; Thrown
grouper | Grouper | ambient | Ambient Folk | dreamy late-night | 1 2 | Fog-bound guitar and voice from Liz Harris. | Heavy Water/I'd Rather Be Sleeping; Living Room; Clearing; Holding
ludovico-einaudi | Ludovico Einaudi | ambient | Modern Classical | instrumental dreamy nostalgic | 2 3 | Rolling, cinematic piano that found a huge audience. | Nuvole Bianche; Experience; Una Mattina; I Giorni
satoshi-ashikawa | Satoshi Ashikawa | ambient | Kankyō Ongaku | instrumental dreamy cozy | 1 4 | Still Way: weightless Japanese ambient from 1982. | Still Space; Prelude; Still Park; Bamboo

# ── Downtempo & Chillwave (new)
bonobo | Bonobo | downtempo | Downtempo, Electronic | dreamy late-night instrumental | 3 3 | Organic, globe-trotting downtempo built from strings, harps and loops. | Kerala; Cirrus; Kong; Black Sands
tycho | Tycho | downtempo | Chillwave, Ambient Electronic | sunny dreamy instrumental | 3 4 | Sun-bleached guitar and synth instrumentals. | Awake; A Walk; Dive; Epoch
four-tet | Four Tet | downtempo | Electronic, Folktronica | dreamy instrumental upbeat | 3 4 | Warm, crackling electronic music with a folk-collage heart. | Baby; Two Thousand and Seventeen; Angel Echoes; Love Cry
caribou | Caribou | downtempo | Electronic, Psychedelic Pop | dreamy upbeat | 4 4 | Dan Snaith's euphoric, hazy electronic pop. | Can't Do Without You; Odessa; Sun; Home
floating-points | Floating Points | downtempo | Electronic, Jazz | instrumental late-night dreamy | 3 3 | Jazz-schooled electronic music, from club grooves to cosmic suites. | Silhouettes; LesAlpx; Ratio; Last Bloom
washed-out | Washed Out | downtempo | Chillwave | dreamy sunny nostalgic | 2 4 | The hazy, sun-warped bedroom sound that named chillwave. | Feel It All Around; Amor Fati; Eyes Be Closed; Get Lost
toro-y-moi | Toro y Moi | downtempo | Chillwave, Funk | sunny upbeat dreamy | 3 4 | A chillwave pioneer drifting into breezy synth-funk. | So Many Details; Ordinary Pleasure; Freelance; Blessa
kaytranada | Kaytranada | downtempo | Electronic, House | upbeat sunny | 4 4 | Bouncy, swung house and R&B beats from Montreal. | Glowed Up; 10%; Lite Spots; Bus Ride
thievery-corporation | Thievery Corporation | downtempo | Downtempo, Lounge | late-night dreamy | 2 3 | Bossa, dub and lounge blended in a Washington basement. | Lebanese Blonde; The Richest Man in Babylon; Le Monde; Sweet Tides
zero-7 | Zero 7 | downtempo | Downtempo, Trip-Hop | late-night dreamy cozy | 2 3 | Soft-focus British downtempo with velvet vocals. | Destiny; In the Waiting Line; Somersault; Home
massive-attack | Massive Attack | downtempo | Trip-Hop | late-night | 2 2 | Bristol trip-hop: heavy bass, dub space and haunted voices. | Teardrop; Unfinished Sympathy; Angel; Protection
portishead | Portishead | downtempo | Trip-Hop | late-night | 2 2 | Noir trip-hop of scratchy samples and aching vocals. | Glory Box; Sour Times; Roads; Wandering Star
royksopp | Röyksopp | downtempo | Electronic, Downtempo | dreamy upbeat | 3 4 | Norwegian electronic duo: melancholy melodies, playful beats. | Eple; Poor Leno; Remind Me; So Easy
nightmares-on-wax | Nightmares on Wax | downtempo | Downtempo, Trip-Hop | late-night cozy | 2 3 | Warp's soul-sampling downtempo, warm and smoky. | You Wish; Les Nuits; Nights Interlude; Morse

# ── Folk & Songwriters (new)
nick-drake | Nick Drake | folk | Folk | cozy dreamy nostalgic | 1 3 | Fingerpicked, autumnal songs with strings like falling light. | Pink Moon; Northern Sky; River Man; Place to Be
joni-mitchell | Joni Mitchell | folk | Folk, Jazz-Folk | dreamy cozy nostalgic | 2 4 | Open-tuned guitar and a restless, jazz-leaning songwriter's eye. | A Case of You; River; Both Sides Now; Big Yellow Taxi
bon-iver | Bon Iver | folk | Indie Folk | dreamy late-night | 2 3 | Falsetto and cabin-quiet guitar that grew into strange, warm sound. | Skinny Love; Holocene; Re: Stacks; Flume
sufjan-stevens | Sufjan Stevens | folk | Indie Folk, Chamber Pop | dreamy cozy nostalgic | 2 4 | Banjo, whispers and orchestral wonder. | Mystery of Love; Chicago; Should Have Known Better; Death with Dignity
iron-and-wine | Iron & Wine | folk | Indie Folk | cozy dreamy | 1 4 | Hushed, front-porch folk with a soft beard of reverb. | Naked as We Came; Flightless Bird, American Mouth; Such Great Heights; Boy with a Coin
jose-gonzalez | José González | folk | Indie Folk | cozy dreamy | 1 3 | Nylon-string guitar and a near-whispered voice. | Heartbeats; Crosses; Stay Alive; Teardrop
adrianne-lenker | Adrianne Lenker | folk | Folk | cozy dreamy | 1 3 | Raw, intimate songs recorded close to the wood. | anything; Ingydar; Not a Lot, Just Forever; Real House
phoebe-bridgers | Phoebe Bridgers | folk | Indie Folk, Indie Rock | late-night dreamy | 2 3 | Deadpan, beautifully sad songs that bloom into catharsis. | Motion Sickness; Garden Song; Kyoto; Funeral
fleet-foxes | Fleet Foxes | folk | Indie Folk | sunny dreamy nostalgic | 3 4 | Choir-like harmonies over pastoral, sun-warmed folk. | White Winter Hymnal; Mykonos; Helplessness Blues; Blue Ridge Mountains
big-thief | Big Thief | folk | Indie Folk, Indie Rock | dreamy cozy | 2 3 | Tender, shape-shifting indie folk led by Adrianne Lenker. | Simulation Swarm; Masterpiece; Not; Paul
vashti-bunyan | Vashti Bunyan | folk | Folk | cozy dreamy nostalgic | 1 4 | Feather-quiet 1970 folk, rediscovered decades later. | Diamond Day; Glow Worms; Rose Hip November; Winter Is Blue
feist | Feist | folk | Indie Pop, Folk | sunny cozy dreamy | 2 4 | Warm, playful songwriting from Toronto. | 1234; Mushaboom; I Feel It All; Let It Die
simon-garfunkel | Simon & Garfunkel | folk | Folk Rock | nostalgic cozy | 2 4 | Close harmonies and city-weary folk-pop. | The Sound of Silence; America; Kathy's Song; Bridge over Troubled Water
elliott-smith | Elliott Smith | folk | Indie Folk | late-night dreamy nostalgic | 1 2 | Whispered, double-tracked songs, Beatles-sweet and very sad. | Between the Bars; Say Yes; Angeles; Waltz #2 (XO)
`;

export type ExpansionArtist = {
  id: string;
  name: string;
  cluster: string;
  genres: string[];
  moods: Mood[];
  energy: 1 | 2 | 3 | 4 | 5;
  lightness: 1 | 2 | 3 | 4 | 5;
  blurb: string;
  tracks: string[];
  searchName: string;
};

export const EXPANSION_ARTISTS: ExpansionArtist[] = ARTISTS.split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [id, name, cluster, genres, moods, el, blurb, tracks, search] = l.split(' | ').map((s) => s.trim());
    const [e, li] = el.split(' ').map(Number);
    return {
      id,
      name,
      cluster,
      genres: genres.split(', '),
      moods: moods.split(' ') as Mood[],
      energy: e as ExpansionArtist['energy'],
      lightness: li as ExpansionArtist['lightness'],
      blurb,
      tracks: tracks.split('; '),
      searchName: search || name,
    };
  });
