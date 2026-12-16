// Bridges for the expanded atlas: source | target | distance (1 close · 2 genre bridge · 3 bold leap) | pill | reason
const ROWS = `
# Jazz & Bossa, inside
chet-baker | getz-gilberto | 1 | cool jazz → bossa cool | West Coast cool jazz was the sound bossa nova's founders were listening to.
chet-baker | bruno-major | 1 | fragile croon → tender croon | A hushed, half-spoken croon that today's bedroom crooners still chase.
chet-baker | diana-krall | 1 | after-hours trumpet → after-hours piano | Smoky late-night ballads, trumpet or piano.
astrud-gilberto | getz-gilberto | 1 | the voice → the session | Astrud sang the English verse of The Girl from Ipanema on the Getz/Gilberto record.
astrud-gilberto | tom-jobim | 1 | the voice → the songbook | She made Jobim's songs famous outside Brazil.
astrud-gilberto | stacey-kent | 1 | cool bossa → gentle bossa | Plain, unforced voices that let a bossa melody breathe.
tom-jobim | getz-gilberto | 1 | the composer → the recording | Jobim played piano and wrote most of the Getz/Gilberto songs.
tom-jobim | elis-regina | 1 | songbook → great voice | Elis & Tom (1974) paired MPB's greatest voice with its greatest songwriter.
melody-gardot | madeleine-peyroux | 1 | smoky jazz → dusty jazz | Slow, sultry jazz singers with a vintage soul.
melody-gardot | laufey | 1 | slow bossa → modern bossa | Bossa-tinged torch songs for a new generation.
stacey-kent | gretchen-parlato | 1 | gentle bossa → whispered bossa | Soft, close-mic jazz singing with Brazilian phrasing.
samara-joy | laufey | 1 | young standards → new standards | Twenty-somethings bringing the Great American Songbook back.
samara-joy | diana-krall | 1 | rich voice → husky voice | Two jazz singers steeped in the standards.
diana-krall | norah-jones | 1 | jazz piano → piano-jazz | Piano-and-voice jazz for quiet evenings.
madeleine-peyroux | norah-jones | 1 | jazz-blues → velvet jazz | Unhurried, lamp-lit jazz singing with a folk-blues edge.
madeleine-peyroux | amy-winehouse | 2 | billie's shadow → billie's heir | Both carry Billie Holiday's phrasing into new styles.

# Instrumental Groove, inside
vulfpeck | cory-wong | 1 | minimal funk → its guitarist | Cory Wong is Vulfpeck's regular rhythm guitarist.
vulfpeck | tom-misch | 1 | tight funk → bedroom funk | Clean, catchy funk played by jazz-schooled musicians.
cory-wong | parcels | 2 | funk guitar → disco guitar | Bright, choppy rhythm guitar built for dancing.
mildlife | khruangbin | 1 | cosmic funk → thai funk | Spacey, wordless grooves that drift for minutes.
mildlife | glass-beams | 1 | melbourne psych → melbourne raga | Melbourne bands making hypnotic instrumental psych-funk.
glass-beams | khruangbin | 1 | raga funk → thai funk | Eastern-scaled guitar over slow, steady bass.
el-michels-affair | budos-band | 1 | cinematic soul → menacing soul | New York instrumental soul bands from the same Daptone-era scene.
el-michels-affair | surprise-chef | 1 | dusty soul → warm soul | Cinematic, patient instrumental soul.
surprise-chef | badbadnotgood | 1 | instrumental soul → live jazz | Instrumental bands who sound like a hip-hop record played live.
budos-band | mulatu-astatke | 2 | afro-soul → ethio-jazz | The Budos Band's brass borrows its dark modes from Ethio-jazz.
kiefer | tom-misch | 1 | jazz beats → bedroom funk | Jazz chords over soft, nodding drums.
kiefer | nujabes | 1 | piano beats → jazzhop | Jazz piano loops in the beat-tape tradition Nujabes started.

# City Pop, inside
mariya-takeuchi | tatsuro-yamashita | 1 | plastic love → her husband's sound | Tatsuro Yamashita produced and arranged Mariya Takeuchi's records.
mariya-takeuchi | anri | 1 | city glitter → coastal shine | Glossy 80s city pop at its most radio-ready.
mariya-takeuchi | miki-matsubara | 1 | plastic love → stay with me | The two songs that brought city pop back online.
taeko-ohnuki | tatsuro-yamashita | 1 | sugar babe → sugar babe | Ohnuki and Yamashita started out together in the band Sugar Babe.
taeko-ohnuki | ryuichi-sakamoto | 2 | art pop → piano poetry | Sakamoto arranged many of Ohnuki's elegant 80s records.
haruomi-hosono | ymo | 1 | tropical folk → synth pop | Hosono founded Yellow Magic Orchestra.
haruomi-hosono | mac-demarco | 2 | exotica folk → slacker pop | Mac DeMarco has covered Hosono and borrows his gentle, wonky charm.
anri | miki-matsubara | 1 | summer drive → late-night ballad | Late-70s and 80s city pop singers with big, bright choruses.
ymo | cornelius | 1 | synth pioneers → shibuya-kei | Cornelius later toured as part of the YMO family; same playful studio craft.
ymo | ryuichi-sakamoto | 1 | the band → its pianist | Sakamoto was one third of YMO.
fishmans | cero | 1 | dub pop → tokyo groove | Loose, dubby Tokyo band music that floats rather than drives.
fishmans | ichiko-aoba | 2 | drifting dub → hushed folk | Japanese records that treat space and quiet as part of the song.
suchmos | cero | 1 | acid jazz → tokyo groove | The new wave of Tokyo bands reviving city pop with jazz.
suchmos | gen-hoshino | 1 | night cool → day soul | Modern Japanese pop leaning on soul and city pop.
gen-hoshino | tatsuro-yamashita | 1 | soul j-pop → city pop gold | Hoshino openly descends from Yamashita's bright soul-pop.

# Retro Soul, inside
bill-withers | leon-bridges | 1 | plain soul → velvet soul | Warm, plainspoken soul songwriting.
bill-withers | al-green | 1 | warm soul → silky soul | Early-70s soul at its gentlest.
curtis-mayfield | marvin-gaye | 1 | superfly → what's going on | 1971–72 soul records that turned to the street and the state of the world.
curtis-mayfield | black-pumas | 2 | falsetto funk → psych soul | Wah-wah, strings and soul falsetto revived in Austin.
al-green | thee-sacred-souls | 1 | memphis tender → sweet soul | Slow, tender soul made for dancing close.
marvin-gaye | amy-winehouse | 2 | motown → retro soul | Motown's sound carried into a 2000s London voice.
marvin-gaye | dangelo | 2 | velvet soul → neo-soul | D'Angelo's layered falsetto comes straight from Marvin's 70s records.
amy-winehouse | lianne-la-havas | 1 | jazz soul → guitar soul | London singers with jazz phrasing and soul roots.
charles-bradley | leon-bridges | 1 | screaming eagle → velvet revival | Two modern voices reviving 60s soul, raw and smooth.
charles-bradley | durand-jones | 1 | raw soul → sweet soul | The modern soul-revival labels, from Daptone to Colemine.
durand-jones | thee-sacred-souls | 1 | falsetto soul → slow-dance soul | Falsetto-led sweet soul revival bands.
black-pumas | michael-kiwanuka | 1 | psych soul → psych soul | Dusty, psychedelic soul with gospel voices.
thee-sacred-souls | leon-bridges | 1 | sweet soul → velvet soul | Romantic, old-school soul from new bands.

# French Nu-Disco, inside
daft-punk | parcels | 1 | the robots → their protégés | Daft Punk produced Parcels' breakthrough single Overnight.
daft-punk | breakbot | 1 | french touch → ed banger boogie | Filtered French disco with a big smile.
daft-punk | justice | 1 | french house → electro | Justice picked up Daft Punk's French touch for the Ed Banger generation.
breakbot | limperatrice | 1 | glossy boogie → live disco | Falsetto-led French boogie and nu-disco.
lewis-ofman | polo-pan | 1 | home-made pop → tropical electro | Breezy, sunlit French electronic pop.
lewis-ofman | phoenix | 1 | paris synth pop → versailles pop | Light, melodic French pop with summer in it.
sebastien-tellier | air | 1 | velvet pop → space pop | Romantic, cinematic French electronic pop; Tellier recorded for Air's label.
sebastien-tellier | christine-queens | 1 | cinematic pop → dance pop | Theatrical French synth pop with 80s polish.
la-femme | phoenix | 1 | surf psych → french indie | French guitar bands with a pop streak.
la-femme | os-mutantes | 3 | paris psych → são paulo psych | Playful, psychedelic pop from two very different cities.
justice | kavinsky | 1 | electro → night drive | Ed Banger-era French electro with retro synth power.
christine-queens | kavinsky | 2 | synth pop → synthwave | 80s-inspired French synth sounds, from pop to night drive.
kavinsky | air | 2 | neon synths → analog dreams | French synth music with a cinematic streak.

# Dreamy Indie, inside
beach-house | men-i-trust | 1 | slow shimmer → soft groove | Hazy organ and guitar with breathy vocals.
beach-house | cigarettes-after-sex | 1 | dream pop → slowcore | Slow, reverb-soaked dream pop for late nights.
alvvays | japanese-breakfast | 1 | jangle pop → lush pop | Bright, melodic indie pop with dreamy production.
alvvays | beabadoobee | 1 | fuzzy jangle → acoustic indie | Guitar indie with big, catchy melodies.
japanese-breakfast | mitski | 1 | joyful indie → devastating indie | Asian-American indie songwriters who shaped the 2010s.
mitski | clairo | 1 | precise heartbreak → bedroom pop | Diary-honest songwriting, whispered or shouted.
cigarettes-after-sex | mazzy-star | 1 | slowcore → slowcore | Hushed, slow-motion dream pop with one voice at the centre.
boy-pablo | rex-orange-county | 1 | bedroom pop → bedroom pop | Lovesick bedroom pop with jangly guitars.
boy-pablo | mac-demarco | 1 | jangly grins → slacker pop | Wobbly, chorus-drenched guitar pop.
rex-orange-county | clairo | 1 | jazz chords → soft focus | Young bedroom-pop songwriters with jazz chords.
mazzy-star | cocteau-twins | 1 | sun-faded psych → ethereal wave | The two bands that defined dream pop.
cocteau-twins | beach-house | 1 | dream pop source → modern dream pop | Beach House's shimmer descends from Cocteau Twins.

# MPB & Tropicália
caetano-veloso | gilberto-gil | 1 | tropicália → tropicália | They founded Tropicália together in the late 60s.
caetano-veloso | gal-costa | 1 | poet → voice | Gal Costa sang many of Caetano's songs.
caetano-veloso | milton-nascimento | 1 | tropicália → clube da esquina | MPB's great songwriters, Bahia and Minas Gerais.
gilberto-gil | jorge-ben-jor | 1 | groove song → samba-rock | Joyful, rhythm-first Brazilian songwriting.
gilberto-gil | os-mutantes | 1 | tropicália → its band | Os Mutantes backed Gil and Caetano on the Tropicália records.
jorge-ben-jor | tim-maia | 1 | samba-rock → brazilian soul | The swinging, horn-loving side of 70s Brazilian pop.
jorge-ben-jor | marcos-valle | 1 | samba swing → brazilian boogie | Sunny, dance-floor Brazilian grooves.
marcos-valle | azymuth | 1 | boogie → jazz-funk | Azymuth's members played on Marcos Valle's 70s records.
marcos-valle | tom-jobim | 2 | bossa songsmith → bossa master | Marcos Valle started as a bossa nova writer in Jobim's footsteps.
tim-maia | seu-jorge | 1 | soul titan → samba-soul | Big-voiced Brazilian soul from Rio.
tim-maia | marvin-gaye | 2 | brazilian soul → motown soul | Tim Maia brought American soul home to Brazil.
gal-costa | elis-regina | 1 | crystal voice → great voice | The two defining female voices of MPB.
os-mutantes | arthur-verocai | 2 | psych rock → psych orchestra | Adventurous, psychedelic Brazilian studio records of the early 70s.
elis-regina | milton-nascimento | 1 | great voice → great songwriter | Elis recorded Milton's songs and helped launch his career.
milton-nascimento | esperanza-spalding | 2 | minas voice → jazz voice | Esperanza recorded with Milton and covers his songs.
azymuth | arthur-verocai | 1 | jazz-funk → orchestral soul | Lush, groove-heavy instrumental Brazil from the 70s.
azymuth | kiefer | 2 | samba doido → jazz beats | Azymuth's records are a favourite of beat-makers.
ceu | bebel-gilberto | 1 | nova mpb → electronic bossa | Soft, electronic-tinged modern Brazilian song.
ceu | seu-jorge | 1 | dubby mpb → samba-soul | Today's Brazilian singers bringing MPB to a new generation.
bebel-gilberto | getz-gilberto | 1 | daughter → father | Bebel is João Gilberto's daughter.
bebel-gilberto | thievery-corporation | 2 | lounge bossa → lounge dub | Bossa nova in soft lounge electronics.
arthur-verocai | madlib | 2 | orchestral soul → sampled soul | Verocai's 1972 record became a treasure chest for hip-hop producers.
seu-jorge | jorge-ben-jor | 1 | samba-soul → samba-rock | Easygoing Rio samba with a soul swing.

# Spiritual & New Jazz
kamasi-washington | pharoah-sanders | 1 | epic jazz → spiritual jazz | Kamasi's choirs and saxophone are Pharoah's spiritual jazz, widescreen.
kamasi-washington | alice-coltrane | 1 | cosmic epic → cosmic jazz | LA spiritual jazz that reaches for the sky.
kamasi-washington | badbadnotgood | 2 | spiritual jazz → live jazz | The new jazz generation that grew up on hip-hop.
alice-coltrane | pharoah-sanders | 1 | harp → tenor | They played together in John Coltrane's last group and on Alice's records.
pharoah-sanders | floating-points | 2 | spiritual jazz → promises | Pharoah's last album, Promises (2021), was made with Floating Points.
yussef-dayes | nubya-garcia | 1 | london drums → london sax | The South London jazz scene.
yussef-dayes | tom-misch | 1 | broken beat → bedroom funk | They made the album What Kinda Music together.
nubya-garcia | ezra-collective | 1 | london sax → london party jazz | Nubya and Ezra Collective came up through London's Tomorrow's Warriors.
ezra-collective | kokoroko | 1 | party jazz → afrobeat jazz | London jazz bands built on Afrobeat rhythms.
alfa-mist | yussef-dayes | 1 | keys → drums | South London jazz with hip-hop in its blood.
alfa-mist | jordan-rakei | 1 | jazz keys → jazz soul | London artists blending jazz, hip-hop and soul.
makaya-mccraven | kamasi-washington | 1 | beat science → epic jazz | Jazz built for hip-hop-minded listeners.
makaya-mccraven | gogo-penguin | 1 | edited jazz → electronic jazz | Jazz that borrows the precision of electronic music.
robert-glasper | erykah-badu | 1 | jazz piano → neo-soul | Glasper plays with and produces neo-soul's leading voices.
robert-glasper | herbie-hancock | 1 | black radio → headhunters | Glasper's keyboard jazz descends from Herbie's.
esperanza-spalding | herbie-hancock | 1 | bass and voice → piano | Virtuosic jazz with a love of pop and funk.
esperanza-spalding | gretchen-parlato | 1 | jazz voice → vocal jazz | Modern jazz singers with Brazilian leanings.
gogo-penguin | nils-frahm | 2 | jazz trio → modern classical | Piano music between jazz, minimalism and electronics.
snarky-puppy | cory-wong | 2 | fusion → funk guitar | Big, joyful fusion and funk played by virtuosos.
snarky-puppy | butcher-brown | 1 | fusion → jazz-funk | Groove-first jazz bands with hip-hop chops.
herbie-hancock | joni-mitchell | 2 | jazz → joni | Herbie's River: The Joni Letters reimagined Joni Mitchell's songs as jazz.
herbie-hancock | mulatu-astatke | 2 | jazz-funk → ethio-jazz | Modal 60s jazz that both took in different directions.
butcher-brown | anderson-paak | 2 | jazz-funk → mellow funk | Drummer-led funk and hip-hop with live-jazz energy.

# Afro & Desert Grooves
fela-kuti | tony-allen | 1 | afrobeat → its drummer | Tony Allen co-created Afrobeat as Fela's drummer.
fela-kuti | antibalas | 1 | afrobeat → afrobeat revival | Antibalas carry Fela's horn-led sound from Brooklyn.
fela-kuti | ebo-taylor | 1 | lagos → accra | West African funk and highlife from the same 70s moment.
ebo-taylor | william-onyeabor | 1 | highlife funk → synth funk | 70s West African funk records rediscovered decades later.
ebo-taylor | budos-band | 2 | highlife → afro-soul | Brassy funk with West African roots.
mulatu-astatke | kokoroko | 2 | ethio-jazz → afrobeat jazz | Modal, horn-led African jazz across fifty years.
ali-farka-toure | tinariwen | 1 | desert blues → tuareg blues | The hypnotic guitar blues of the Sahara.
ali-farka-toure | songhoy-blues | 1 | niger blues → bamako rock | Songhoy Blues come from Ali Farka Touré's corner of Mali.
tinariwen | bombino | 1 | tuareg blues → tuareg rock | Tuareg guitar music from Mali and Niger.
bombino | mdou-moctar | 1 | tuareg rock → tuareg shred | Niger's electric Tuareg guitarists.
mdou-moctar | altin-gun | 2 | sahara psych → anatolian psych | Psychedelic rock from outside the West.
altin-gun | khruangbin | 1 | anatolian psych → thai funk | Khruangbin and Altın Gün both rework old regional records into psych grooves.
orchestra-baobab | ali-farka-toure | 1 | dakar → niger | Easygoing West African guitar music.
orchestra-baobab | ebo-taylor | 1 | afro-cuban → highlife | Swaying West African dance bands.
tony-allen | ezra-collective | 2 | afrobeat drums → london drums | Tony Allen's drumming is the root of London's Afrobeat-jazz scene.
antibalas | budos-band | 1 | afrobeat revival → afro-soul | Brooklyn's Daptone circle, horns and all.
william-onyeabor | caribou | 2 | synth funk → euphoric electronics | Homemade synth funk and euphoric electronics share a bright, looping pulse.
songhoy-blues | mdou-moctar | 1 | desert rock → desert shred | Sahara guitar bands playing with rock energy.
jorge-ben-jor | ebo-taylor | 3 | samba-rock → highlife | Ponta de Lança Africano: Brazilian and West African grooves share a pulse.
khruangbin | tinariwen | 2 | thai funk → desert blues | Hypnotic, reverb-soaked guitar from far-flung places.

# Jazz Rap & Beats
tribe-called-quest | digable-planets | 1 | jazz rap → jazz rap | Early-90s jazz rap's two coolest crews.
tribe-called-quest | de-la-soul | 1 | native tongues → native tongues | Both belonged to the Native Tongues collective.
tribe-called-quest | j-dilla | 1 | the group → its producer | Dilla co-produced Tribe's later albums with Q-Tip.
tribe-called-quest | nujabes | 2 | jazz rap → jazzhop | Nujabes built his sound on Tribe-style jazz loops.
j-dilla | madlib | 1 | swung drums → crate digging | They made the album Champion Sound together as Jaylib.
j-dilla | knxwledge | 1 | donuts → beat tapes | Knxwledge's loop-based beats descend from Donuts.
j-dilla | dangelo | 2 | beat maker → neo-soul | Dilla's off-kilter swing shaped D'Angelo's Voodoo sessions.
madlib | mf-doom | 1 | beats → rhymes | Madlib and DOOM made Madvillainy as Madvillain.
madlib | mndsgn | 1 | stones throw → stones throw | Woozy Stones Throw beat music.
mf-doom | pharcyde | 2 | villain → goofy | Off-kilter, cartoonish 90s rap.
digable-planets | common | 1 | cool jazz rap → conscious jazz rap | Jazz-tinged rap with a thoughtful streak.
de-la-soul | pharcyde | 1 | daisy age → la daze | Playful, sample-rich alternative rap.
common | mos-def | 1 | chicago → brooklyn | Soulquarians-era conscious rap.
common | erykah-badu | 1 | rap → neo-soul | Both were Soulquarians, the collective behind neo-soul's classics.
pharcyde | j-dilla | 1 | runnin' → its producer | Dilla produced Runnin' and Drop for the Pharcyde.
mos-def | lauryn-hill | 1 | poet-rapper → rap-soul | Rap and soul singing in one voice.
mndsgn | steve-lacy | 2 | woozy beats → bedroom funk | Lo-fi, synth-wobbly funk and R&B.
knxwledge | anderson-paak | 2 | beat tapes → nxworries | Knxwledge and Anderson .Paak record together as NxWorries.
dj-okawari | nujabes | 1 | piano jazzhop → jazzhop | The Japanese jazzhop wave that followed Nujabes.
dj-okawari | uyama-hiroto | 1 | gentle piano → sax hush | Soft, melodic Japanese jazzhop.
shing02 | nujabes | 1 | the voice → the producer | Shing02 rapped on Nujabes' Luv(sic) series and Battlecry.
shing02 | uyama-hiroto | 1 | rhymes → sax | Hydeout Productions collaborators.
tomppabeats | nujabes | 1 | lo-fi loops → the original | Tomppabeats' lo-fi loops follow Nujabes' gentle jazzhop.
tomppabeats | dj-okawari | 1 | study loops → piano beats | Short, cozy lo-fi hip-hop loops.

# Neo-Soul & R&B
dangelo | erykah-badu | 1 | voodoo → baduizm | The two pillars of late-90s neo-soul.
dangelo | anderson-paak | 2 | behind the beat → mellow funk | Drum-forward, live-band soul.
erykah-badu | jill-scott | 1 | mystic soul → philly soul | Neo-soul's leading women.
erykah-badu | hiatus-kaiyote | 2 | jazz soul → future soul | Jazz-heavy, adventurous soul singing.
jill-scott | lauryn-hill | 1 | spoken soul → rap soul | Warm, poetic soul from the neo-soul era.
jill-scott | cleo-sol | 2 | philly warmth → london velvet | Graceful, warm neo-soul across two decades.
lauryn-hill | amy-winehouse | 2 | doo wop → girl-group soul | Retro-minded soul with a hip-hop backbone.
daniel-caesar | giveon | 1 | gospel r&b → old-soul r&b | Hushed, old-soul R&B ballads.
daniel-caesar | her | 1 | best part → its duet | Daniel Caesar and H.E.R. sing Best Part together.
her | snoh-aalegra | 1 | low-lit r&b → slow-burn soul | Smooth, low-lit modern R&B.
jordan-rakei | moonchild | 1 | silky soul → feather soul | Soft, jazz-inflected neo-soul.
jordan-rakei | tom-misch | 1 | london soul → london funk | London's jazz-soul songwriters.
hiatus-kaiyote | moonchild | 1 | future soul → soft soul | Adventurous, harmonically rich neo-soul bands.
hiatus-kaiyote | badbadnotgood | 2 | twisting soul → live jazz | Jazz-trained bands writing soul.
moonchild | cleo-sol | 1 | woodwinds → velvet | Gentle, understated neo-soul.
snoh-aalegra | solange | 1 | cinematic soul → art soul | Minimal, cinematic R&B.
giveon | leon-bridges | 2 | baritone r&b → velvet soul | Deep, old-soul voices in a modern world.
steve-lacy | solange | 1 | bedroom funk → art soul | Lo-fi, warm art-soul from the same LA orbit.
steve-lacy | clairo | 2 | wobbly guitar → bedroom pop | DIY bedroom recordings with soft, catchy hooks.
solange | erykah-badu | 1 | art soul → mystic soul | Experimental, spiritual neo-soul.
masego | anderson-paak | 1 | trap house jazz → mellow funk | Jazzy, playful R&B with live instruments.
masego | kamasi-washington | 2 | sax r&b → sax epic | Saxophone at the centre of modern Black music.
masego | jordan-rakei | 1 | jazz r&b → jazz soul | Jazz-trained R&B singers.

# Ambient & Modern Classical
brian-eno | harold-budd | 1 | ambient → soft piano | Eno and Budd made The Plateaux of Mirror and The Pearl together.
brian-eno | hiroshi-yoshimura | 1 | ambient → kankyō ongaku | Japan's environmental music grew from Eno's ambient idea.
brian-eno | air | 2 | ambient → space pop | Air's floating synths owe plenty to Eno.
nils-frahm | olafur-arnalds | 1 | felt piano → icelandic piano | They recorded together; both work with piano and electronics.
nils-frahm | hania-rani | 1 | felt piano → luminous piano | Modern pianists blending acoustic and electronic.
olafur-arnalds | kiasmos | 1 | piano → minimal techno | Kiasmos is Ólafur Arnalds' electronic duo.
max-richter | olafur-arnalds | 1 | post-minimal → modern classical | Strings, piano and quiet emotion.
max-richter | ludovico-einaudi | 1 | daylight → white clouds | The most-played modern classical composers.
ryuichi-sakamoto | hiroshi-yoshimura | 1 | piano elegy → synth miniatures | Japanese music of space and stillness.
ryuichi-sakamoto | ichiko-aoba | 2 | piano poetry → hushed folk | Delicate Japanese music where silence matters.
hiroshi-yoshimura | satoshi-ashikawa | 1 | kankyō → still way | Japanese environmental music of the early 80s.
midori-takada | satoshi-ashikawa | 1 | marimba → still way | Rediscovered Japanese ambient and minimal records.
midori-takada | hiroshi-yoshimura | 1 | percussion meditation → synth meditation | Cult Japanese ambient from the 80s.
joep-beving | ludovico-einaudi | 1 | hushed piano → rolling piano | Gentle solo piano for slow listening.
joep-beving | nils-frahm | 1 | solo piano → felt piano | Intimate, close-mic piano.
harold-budd | cocteau-twins | 2 | soft piano → ethereal wave | Budd made The Moon and the Melodies with Cocteau Twins.
grouper | cocteau-twins | 2 | fog → shimmer | Reverb-drowned voices and guitars.
grouper | adrianne-lenker | 2 | ambient folk → raw folk | Quiet, intimate guitar and voice.
kiasmos | four-tet | 2 | minimal techno → folktronica | Emotional, melodic electronic music.
ludovico-einaudi | hania-rani | 1 | cinematic piano → luminous piano | Melodic piano music for wide audiences.

# Downtempo & Chillwave
bonobo | four-tet | 1 | organic downtempo → folktronica | Warm, sample-rich British electronic music.
bonobo | nightmares-on-wax | 1 | ninja tune → warp | British downtempo's lineage, from the 90s on.
bonobo | khruangbin | 2 | globe-trotting loops → globe-trotting grooves | Instrumental music stitched from far-flung sounds.
tycho | washed-out | 1 | sun-bleached → sun-warped | Hazy, sunlit chillwave.
tycho | four-tet | 2 | guitar synths → crackle | Melodic instrumental electronic music.
four-tet | caribou | 1 | folktronica → euphoria | Close friends and frequent tour-mates in UK electronic music.
four-tet | floating-points | 1 | crackle → cosmic | London electronic producers with jazz in their ears.
caribou | toro-y-moi | 2 | hazy electronic → chillwave funk | Psychedelic, dance-leaning electronic pop.
floating-points | kiefer | 2 | jazz electronic → jazz beats | Jazz harmony inside electronic production.
washed-out | toro-y-moi | 1 | chillwave → chillwave | The two founders of chillwave.
washed-out | beach-house | 2 | chillwave → dream pop | Hazy, reverb-heavy dreaming.
toro-y-moi | mac-demarco | 2 | breezy funk → slacker pop | Lo-fi, sun-warped pop and funk.
kaytranada | anderson-paak | 1 | swung house → mellow funk | Kaytranada produced tracks with Anderson .Paak.
kaytranada | steve-lacy | 2 | bouncy beats → bedroom funk | Swung, funky beats and lo-fi R&B.
kaytranada | daft-punk | 2 | swung house → french house | Filtered, bouncy house music.
thievery-corporation | zero-7 | 1 | lounge dub → velvet downtempo | Turn-of-the-century chill-out.
thievery-corporation | nightmares-on-wax | 1 | lounge → smoky downtempo | Dubby, laid-back downtempo.
zero-7 | air | 1 | british downtempo → french downtempo | Soft-focus downtempo with velvet vocals.
zero-7 | jose-gonzalez | 1 | downtempo → nylon string | José González sang on Zero 7's The Garden.
massive-attack | portishead | 1 | bristol → bristol | Bristol trip-hop's two pillars.
massive-attack | nightmares-on-wax | 1 | trip-hop → downtempo | Dub-heavy, sample-based UK music from the early 90s.
portishead | amy-winehouse | 3 | noir trip-hop → noir soul | Torch-song vocals over vintage, cinematic sounds.
royksopp | air | 1 | norwegian electronic → french electronic | Melancholy, melodic European electronic pop.
royksopp | caribou | 2 | playful beats → euphoric beats | Bright, emotional electronic music.
nightmares-on-wax | j-dilla | 2 | soul samples → soul chops | Soul-sampling beat music from either side of the Atlantic.
tycho | polo-pan | 2 | sunlit synths → tropical electro | Sunny, melodic electronic music.

# Folk & Songwriters
nick-drake | elliott-smith | 1 | autumn folk → whisper folk | Quiet, fingerpicked songs of melancholy.
nick-drake | jose-gonzalez | 1 | fingerpicking → nylon string | Hushed, intricate acoustic guitar.
nick-drake | vashti-bunyan | 1 | english folk → english folk | Late-60s English folk recorded with Joe Boyd's circle.
joni-mitchell | simon-garfunkel | 1 | open tunings → close harmonies | Late-60s folk songwriting at its peak.
joni-mitchell | feist | 1 | restless songwriter → playful songwriter | Warm, inventive songwriting with a jazz ear.
joni-mitchell | phoebe-bridgers | 2 | confessional → confessional | Honest, detailed songwriting about love and loss.
bon-iver | sufjan-stevens | 1 | cabin falsetto → banjo whisper | The defining voices of 2000s indie folk.
bon-iver | iron-and-wine | 1 | falsetto → front porch | Hushed, reverb-wrapped indie folk.
bon-iver | fleet-foxes | 1 | wisconsin → seattle | Harmony-rich indie folk from 2008.
sufjan-stevens | phoebe-bridgers | 1 | orchestral wonder → sad catharsis | Tender, devastating indie folk.
iron-and-wine | jose-gonzalez | 1 | front porch → nylon string | Soft-spoken acoustic indie folk.
jose-gonzalez | feist | 2 | quiet covers → warm songs | Gentle acoustic songwriting from the 2000s.
adrianne-lenker | big-thief | 1 | solo → the band | Adrianne Lenker writes and sings for Big Thief.
adrianne-lenker | vashti-bunyan | 1 | raw folk → feather folk | Close, intimate folk recordings.
phoebe-bridgers | big-thief | 1 | sad catharsis → tender shapeshift | Leading voices of 2020s indie folk.
fleet-foxes | simon-garfunkel | 1 | choir harmonies → close harmonies | Harmony-driven folk-pop.
big-thief | mitski | 2 | indie folk → indie rock | Raw, emotional indie songwriting.
feist | beabadoobee | 2 | playful indie → acoustic indie | Sweet, guitar-led indie songs.
elliott-smith | phoebe-bridgers | 1 | whisper → deadpan | Phoebe Bridgers often names Elliott Smith as a key influence.
simon-garfunkel | bill-withers | 3 | folk-pop → folk soul | Bridge over Troubled Water and Lean on Me: two early-70s songs of friendship.
vashti-bunyan | ichiko-aoba | 2 | feather folk → hushed folk | Whisper-soft vocals and delicate acoustic guitar.
fleet-foxes | indie | 2 | pastoral → indie | Harmony-rich indie folk was a big part of 2000s indie.
michael-kiwanuka | bon-iver | 3 | folk soul → indie folk | Soulful, slow-burning songwriting with folk roots.
# Links inside territories, so each one can be walked end to end
makaya-mccraven | yussef-dayes | 1 | beat-scene drums → beat-scene drums | Drummer-leaders who blur live jazz and hip-hop production.
kamasi-washington | ezra-collective | 1 | cosmic big band → party big band | Big, horn-heavy bands that brought jazz back to young crowds.
robert-glasper | kamasi-washington | 1 | jazz-hip-hop keys → cosmic sax | Both played on Kendrick Lamar's To Pimp a Butterfly.
herbie-hancock | alice-coltrane | 2 | electric jazz → astral jazz | Pioneers who took jazz electric and cosmic in the early 70s.
snarky-puppy | robert-glasper | 1 | fusion collective → jazz-hip-hop keys | Groove-first modern fusion with gospel and R&B chords.
butcher-brown | alfa-mist | 1 | Richmond jazz-funk → London jazz-beats | Jazz bands that play like beatmakers.
mulatu-astatke | fela-kuti | 1 | Ethio-jazz → Afrobeat | Two 70s pioneers fusing African rhythm with jazz horns.
kokoroko | tony-allen | 1 | London Afrobeat → Afrobeat drums | Today's London Afrobeat grows straight from Tony Allen's drumming.
dj-okawari | j-dilla | 2 | piano beats → soul-chop beats | Jazzy sample-based beats built on Dilla's loose swing.
dj-okawari | mndsgn | 2 | piano beats → soft beats | Mellow, melodic instrumental hip-hop for late nights.
brian-eno | max-richter | 2 | ambient → post-minimalism | Slow, repeating music made for listening in the background or up close.
harold-budd | nils-frahm | 2 | ambient piano → felt piano | Soft, reverb-soaked piano that hangs in the air.
grouper | harold-budd | 2 | drone folk → ambient piano | Hazy, slow music where sound blurs into space.
grouper | hiroshi-yoshimura | 2 | drone folk → environmental | Quiet, washed-out sound meant to sit in a room.
kaytranada | floating-points | 2 | house-funk beats → club jazz | Club producers who build tracks from soul and jazz textures.
kaytranada | caribou | 2 | bouncy house → warm house | Warm, danceable electronic music with a human feel.
`;

export type ExpansionBridge = [string, string, 1 | 2 | 3, string, string];

/** Rows as [source, target, distance, reason, short], the same shape as the original bridge table. */
export const EXPANSION_BRIDGES: ExpansionBridge[] = ROWS.split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [a, b, d, short, reason] = l.split(' | ').map((s) => s.trim());
    return [a, b, Number(d) as 1 | 2 | 3, reason, short];
  });
