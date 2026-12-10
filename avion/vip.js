/* =========================================================
   👑 PERSONNALITÉS EN VOYAGE — registre et voyages RÉELS
   Chaque personnalité a sa ville et voyage sur un VRAI vol (le même sur la carte, en 3D,
   dans la fiche du vol et dans l'aérogare de départ comme d'arrivée), puis rentre chez elle
   quelques jours plus tard. Une même personne n'est jamais à deux endroits à la fois.
   Les chefs d'État ne prennent pas de vol de ligne : ils arrivent à N'Djili dans leur
   avion présidentiel (voir vipStateWho, utilisé par l'aérogare et la 3D).
   Joueurs, entraîneurs, dirigeants : vrais noms et vraies années de naissance (saison 2025-2026).
   ========================================================= */
// [id, type, prénom, nom, rôle, nationalité, avatar, année de naissance, femme, ville (aéroport),
//  destinations, cycle (jours), premier jour, séjour (jours), entourage, note, fin de validité (AAAA-MM-JJ)]
const VIP_RAW=[
  // ============ INSTANCES ============
  ["o-com","org","Ursula","von der Leyen","présidente de la Commission européenne","DE","👩🏼‍💼",1958,1,"BRU","ADD,FIH,NBO,CDG",18,6,2,5,"Sommet Union européenne – Afrique : financement des transports.","2029-11-30"],
  ["o-au","org","Mahmoud Ali","Youssouf","président de la Commission de l’Union africaine","DJ","🧑🏿‍💼",1965,0,"ADD","FIH,NBO,CDG,JNB",16,8,3,5,"Union africaine : marché unique du transport aérien africain."],
  ["o-un","org","António","Guterres","secrétaire général des Nations unies","PT","👨🏼‍💼",1949,0,"JFK","ADD,NBO,FIH,CDG",20,12,2,5,"Mission humanitaire et rencontre avec la MONUSCO.","2026-12-31"],
  ["o-caf","org","Patrice","Motsepe","président de la CAF","ZA","🏛️",1962,0,"JNB","CAI,ADD,FIH,CMN,CDG",12,4,3,6,"Confédération africaine de football : tirage au sort et commissions."],
  ["o-fifa","org","Gianni","Infantino","président de la FIFA","CH","🏛️",1970,0,"ZRH","CDG,ADD,FIH,DOH,JFK",20,8,2,6,"Conseil de la FIFA et développement du football."],
  ["o-uefa","org","Aleksander","Čeferin","président de l’UEFA","SI","🏛️",1967,0,"GVA","CDG,MAD,LHR,FCO",24,14,2,5,"Comité exécutif de l’UEFA."],
  ["o-cio","org","Kirsty","Coventry","présidente du Comité international olympique","ZW","🏛️",1983,1,"GVA","CDG,JNB,ADD,LHR",28,18,2,5,"Comité international olympique : commission des Jeux."],
  ["o-caf2","org","Véron","Mosengo-Omba","secrétaire général de la CAF","CD","🏛️",1961,0,"CAI","FIH,ADD,CMN,JNB",13,10,2,4,"Commission des compétitions de la CAF et inspection des stades."],
  ["o-fff","org","Philippe","Diallo","président de la Fédération française de football","FR","🏛️",1962,0,"CDG","ABJ,DSS,CMN,FIH",18,3,2,4,"Fédération française de football : partenariats avec les fédérations africaines."],
  ["o-oms","org","Tedros","Adhanom Ghebreyesus","directeur général de l’Organisation mondiale de la santé","ET","🏛️",1965,0,"GVA","ADD,NBO,JFK,DEL,SIN,FIH",19,5,2,4,"OMS : santé mondiale et campagnes de vaccination.","2027-08-15"],
  ["o-fmi","org","Kristalina","Georgieva","directrice générale du Fonds monétaire international","BG","🏛️",1953,1,"IAD","LHR,CDG,ADD,NBO,HND,GRU",21,9,2,4,"FMI : réunions avec les ministres des Finances."],
  ["o-bm","org","Ajay","Banga","président de la Banque mondiale","US","🏛️",1959,0,"IAD","ADD,LOS,DEL,JNB,GRU,FIH",22,13,2,4,"Banque mondiale : projets d’infrastructures et d’énergie."],
  ["o-omc","org","Ngozi","Okonjo-Iweala","directrice générale de l’Organisation mondiale du commerce","NG","🏛️",1954,1,"GVA","LOS,ADD,PEK,JFK,DXB",20,3,2,4,"OMC : négociations commerciales."],
  ["o-wada","org","Witold","Bańka","président de l’Agence mondiale antidopage","PL","🏛️",1984,0,"WAW","CDG,ZRH,ADD",30,21,2,3,"Séminaire sur les contrôles antidopage."],

  // ============ SÉLECTIONS NATIONALES (A) ============
  ["t-cd","team","Léopards","de RD Congo","équipe nationale de la RD Congo","CD","🦁",0,0,"FIH","CDG,BRU,CMN,ABJ,ADD,JNB",9,1,5,0,"Les Léopards : rassemblement des joueurs, match international, puis retour."],
  ["t-fr","team","Les Bleus","(France)","équipe de France","FR","🐓",0,0,"CDG","ABJ,CMN,FIH,LIS,MAD,FCO",11,3,4,0,"Rassemblement des internationaux et match à l’extérieur."],
  ["t-ma","team","Lions de l’Atlas","(Maroc)","équipe nationale du Maroc","MA","🦁",0,0,"CMN","CDG,ABJ,FIH,DSS,CAI",10,9,5,0,"Rassemblement et match international."],
  ["t-sn","team","Lions de la Teranga","(Sénégal)","équipe nationale du Sénégal","SN","🦁",0,0,"DSS","CDG,CMN,ABJ,FIH",12,2,4,0,"Déplacement pour un match international."],
  ["t-ci","team","Éléphants","(Côte d’Ivoire)","équipe nationale de Côte d’Ivoire","CI","🐘",0,0,"ABJ","CDG,CMN,FIH,DSS",10,6,5,0,"Stage de préparation et match international."],
  ["t-ng","team","Super Eagles","(Nigeria)","équipe nationale du Nigeria","NG","🦅",0,0,"LOS","ADD,LHR,ABJ,FIH,CMN",11,7,5,0,"Rassemblement des joueurs évoluant en Europe."],
  ["t-dz","team","Fennecs","(Algérie)","équipe nationale d’Algérie","DZ","🦊",0,0,"ALG","CDG,TUN,CMN,CAI",13,5,4,0,"Double confrontation internationale."],
  ["t-tn","team","Aigles de Carthage","(Tunisie)","équipe nationale de Tunisie","TN","🦅",0,0,"TUN","CDG,CMN,CAI,ALG",12,14,4,0,"Stage et match à l’extérieur."],
  ["t-gh","team","Black Stars","(Ghana)","équipe nationale du Ghana","GH","⭐",0,0,"ACC","LHR,ABJ,LOS,CDG",14,4,4,0,"Match international et retour au pays."],
  ["t-za","team","Bafana Bafana","(Afrique du Sud)","équipe nationale d’Afrique du Sud","ZA","🦌",0,0,"JNB","CPT,ADD,LAD,HRE,FIH",15,11,4,0,"Rassemblement avant un match international."],
  ["t-cm","team","Lions Indomptables","(Cameroun)","équipe nationale du Cameroun","CM","🦁",0,0,"DLA","ABJ,CDG,ADD,FIH",12,8,5,0,"Stage de préparation puis match international."],
  ["t-ml","team","Aigles","(Mali)","équipe nationale du Mali","ML","🦅",0,0,"BKO","DSS,ABJ,CMN,CDG",16,12,4,0,"Match international et retour à Bamako."],
  ["t-bf","team","Étalons","(Burkina Faso)","équipe nationale du Burkina Faso","BF","🐎",0,0,"OUA","ABJ,ACC,CMN",16,13,4,0,"Déplacement pour un match international."],
  ["t-bj","team","Guépards","(Bénin)","équipe nationale du Bénin","BJ","🐆",0,0,"COO","ABJ,CDG,LOS",17,10,4,0,"Match international et retour."],
  ["t-gn","team","Syli national","(Guinée)","équipe nationale de Guinée","GN","🐘",0,0,"CKY","DSS,ABJ,CMN",15,6,4,0,"Stage de préparation à l’étranger."],
  ["t-zm","team","Chipolopolo","(Zambie)","équipe nationale de Zambie","ZM","🦅",0,0,"LUN","JNB,FBM,ADD",18,15,4,0,"Déplacement pour un match international."],
  ["t-zw","team","Warriors","(Zimbabwe)","équipe nationale du Zimbabwe","ZW","🦓",0,0,"HRE","JNB,ADD,LUN",19,9,4,0,"Rassemblement régional."],
  ["t-ar","team","Albiceleste","(Argentine)","équipe nationale d’Argentine","AR","🇦🇷",0,0,"EZE","MAD,MIA,JFK,GRU",20,7,4,0,"Match international."],
  ["t-br","team","Seleção","(Brésil)","équipe nationale du Brésil","BR","🇧🇷",0,0,"GRU","LIS,MAD,MIA,EZE",19,12,4,0,"Match international."],
  ["t-be","team","Diables rouges","(Belgique)","équipe nationale de Belgique","BE","😈",0,0,"BRU","CDG,AMS,LHR,FIH",16,9,3,0,"Rassemblement et match international."],
  ["t-en","team","Three Lions","(Angleterre)","équipe d’Angleterre","GB","🦁",0,0,"LHR","CDG,MAD,AMS,FCO",17,5,3,0,"Match international à l’extérieur."],
  ["t-pt","team","Seleção das Quinas","(Portugal)","équipe nationale du Portugal","PT","🇵🇹",0,0,"LIS","MAD,CDG,FCO,LHR",18,13,3,0,"Match international."],
  ["t-es","team","La Roja","(Espagne)","équipe nationale d’Espagne","ES","🇪🇸",0,0,"MAD","CDG,LIS,FCO,AMS",17,2,3,0,"Match international."],
  // jeunes et féminines : effectifs non publiés ici (pas de faux noms) — joueuses et joueurs anonymes
  ["t-cdf","team","Léopards dames","(RD Congo)","équipe nationale féminine de la RD Congo","CD","🦁",0,1,"FIH","ABJ,CMN,JNB,ADD",14,5,5,0,"Sélection féminine : stage et match international."],
  ["t-frf","team","Les Bleues","(France)","équipe de France féminine","FR","🐓",0,1,"CDG","LHR,MAD,AMS,LIS",15,9,3,0,"Rassemblement et match international féminin."],
  ["t-cd23","team","Léopards U23","(RD Congo)","équipe nationale U23 de la RD Congo","CD","🦁",0,0,"FIH","ABJ,CMN,CAI,DSS",13,7,5,0,"Tournoi international U23."],
  ["t-cd20","team","Léopards U20","(RD Congo)","équipe nationale U20 de la RD Congo","CD","🦁",0,0,"FIH","ABJ,CMN,CAI,JNB",12,10,5,0,"Tournoi international des moins de 20 ans."],
  ["t-ci23","team","Éléphants U23","(Côte d’Ivoire)","équipe nationale U23 de Côte d’Ivoire","CI","🐘",0,0,"ABJ","CDG,CMN,FIH",11,2,5,0,"Tournoi international U23."],
  ["t-fr20","team","Bleuets U20","(France)","équipe de France U20","FR","🐓",0,0,"CDG","ABJ,FIH,CMN,LIS",12,11,4,0,"Tournoi international des moins de 20 ans."],

  // ============ CLUBS ============
  ["c-tpm","club","TP","Mazembe","TP Mazembe (Lubumbashi)","CD","🦉",0,0,"FBM","FIH,JNB,ADD,LUN,DAR",10,3,4,0,"Déplacement du club de Lubumbashi."],
  ["c-vita","club","AS","V.Club","AS V.Club (Kinshasa)","CD","🦅",0,0,"FIH","FBM,BZV,ABJ,LAD",13,6,4,0,"Déplacement du club kinois."],
  ["c-dcmp","club","DCMP","(Daring Club Motema Pembe)","DCMP (Kinshasa)","CD","💚",0,0,"FIH","FBM,BZV,LBV",15,11,3,0,"Déplacement du club kinois."],
  ["c-lup","club","FC Saint-Éloi","Lupopo","FC Saint-Éloi Lupopo (Lubumbashi)","CD","🚂",0,0,"FBM","FIH,JNB,LUN",16,8,3,0,"Déplacement du club de Lubumbashi."],
  ["c-asec","club","ASEC","Mimosas","ASEC Mimosas (Abidjan)","CI","🐝",0,0,"ABJ","FIH,CDG,DSS,ACC",12,9,3,0,"Déplacement continental et retour."],
  ["c-raja","club","Raja","Casablanca","Raja Club Athletic (Casablanca)","MA","🦅",0,0,"CMN","CDG,ABJ,CAI,TUN",11,2,4,0,"Déplacement continental."],
  ["c-wac","club","Wydad","Casablanca","Wydad Athletic Club (Casablanca)","MA","🔴",0,0,"CMN","ABJ,TUN,CAI,FIH",12,13,4,0,"Déplacement continental."],
  ["c-ahl","club","Al","Ahly","Al Ahly SC (Le Caire)","EG","🦅",0,0,"CAI","ADD,DXB,FIH,TUN",10,5,4,0,"Déplacement continental."],
  ["c-zam","club","Zamalek","SC","Zamalek SC (Le Caire)","EG","⚪",0,0,"CAI","ADD,TUN,CMN",14,10,4,0,"Déplacement continental."],
  ["c-est","club","Espérance","de Tunis","Espérance sportive de Tunis","TN","🔴",0,0,"TUN","CDG,CMN,CAI,FIH",12,7,4,0,"Déplacement continental."],
  ["c-sun","club","Mamelodi","Sundowns","Mamelodi Sundowns (Pretoria)","ZA","🟡",0,0,"JNB","CPT,ADD,FIH,LAD",11,8,4,0,"Déplacement continental."],
  ["c-sim","club","Simba","SC","Simba SC (Dar es Salaam)","TZ","🔴",0,0,"DAR","ADD,NBO,FBM",14,4,4,0,"Déplacement continental."],
  ["c-yan","club","Young","Africans","Young Africans (Dar es Salaam)","TZ","🟡",0,0,"DAR","NBO,ADD,FIH",17,9,4,0,"Déplacement continental."],
  ["c-psg","club","Paris","Saint-Germain","Paris Saint-Germain","FR","🔴",0,0,"CDG","MAD,LHR,MUC,BCN,LIS",12,7,3,0,"Déplacement européen."],
  ["c-rm","club","Real","Madrid","Real Madrid CF","ES","👑",0,0,"MAD","CDG,LHR,MUC,LIS,FCO",13,5,3,0,"Déplacement européen."],
  ["c-fcb","club","FC","Barcelone","FC Barcelone","ES","🔵",0,0,"BCN","CDG,LHR,MUC,LIS",14,11,3,0,"Déplacement européen."],
  ["c-liv","club","Liverpool","FC","Liverpool FC","GB","🔴",0,0,"MAN","CDG,MAD,MUC,AMS",16,13,3,0,"Déplacement européen."],
  ["c-mci","club","Manchester","City","Manchester City","GB","🔵",0,0,"MAN","CDG,MAD,LIS,FCO",15,9,3,0,"Déplacement européen."],
  ["c-bay","club","Bayern","Munich","FC Bayern Munich","DE","🔴",0,0,"MUC","CDG,MAD,LHR,BCN",15,2,3,0,"Déplacement européen."],
  ["c-int","club","Inter","Milan","Inter Milan","IT","🔵",0,0,"MXP","CDG,MAD,MUC,LHR",17,14,3,0,"Déplacement européen."],
  ["c-mil","club","AC","Milan","AC Milan","IT","🔴",0,0,"MXP","CDG,MAD,LIS",18,8,3,0,"Déplacement."],
  ["c-nas","club","Al","Nassr","Al Nassr (Riyad)","SA","🟡",0,0,"RUH","DXB,DOH,JED",14,12,4,0,"Déplacement."],
  ["c-hil","club","Al","Hilal","Al Hilal (Riyad)","SA","🔵",0,0,"RUH","JED,DXB,DOH",13,10,4,0,"Déplacement."],
  ["c-fla","club","CR","Flamengo","Clube de Regatas do Flamengo","BR","🔴",0,0,"GIG","GRU,EZE,LIS",15,6,4,0,"Déplacement."],

  // ============ CÉLÉBRITÉS ============
  ["s-fally","star","Fally","Ipupa","chanteur congolais","CD","🎤",1977,0,"FIH","CDG,BRU,ABJ,BZV,DXB",11,3,5,6,"Concert, séance de dédicaces et tournée."],
  ["s-koffi","star","Koffi","Olomidé","chanteur de rumba congolaise","CD","🎶",1956,0,"FIH","CDG,BRU,BZV,ABJ",14,9,5,5,"Tournée et concert."],
  ["s-ferre","star","Ferre","Gola","chanteur congolais","CD","🎤",1976,0,"FIH","CDG,BRU,BZV,LAD",13,1,5,5,"Concert et enregistrement."],
  ["s-werra","star","Werrason","","chanteur congolais (Wenge Musica Maison Mère)","CD","🎤",1965,0,"FIH","CDG,BRU,BZV",16,7,5,5,"Concert avec son orchestre."],
  ["s-jb","star","JB","Mpiana","chanteur congolais","CD","🎤",1967,0,"FIH","CDG,BRU,BZV",17,12,5,4,"Concert et tournée."],
  ["s-innoss","star","Innoss’B","","artiste congolais","CD","🎧",1997,0,"FIH","CDG,ABJ,NBO,DXB",13,6,4,4,"Clip et showcase."],
  ["s-gims","star","Gims","","chanteur franco-congolais","FR","🎤",1986,0,"CDG","FIH,ABJ,CMN,DXB",15,4,4,5,"Concert et tournage d’un clip."],
  ["s-dadju","star","Dadju","","chanteur franco-congolais","FR","🎤",1991,0,"CDG","FIH,ABJ,DSS,CMN",15,10,4,4,"Concert et tournée."],
  ["s-damso","star","Damso","","rappeur belgo-congolais","BE","🎤",1992,0,"BRU","FIH,CDG,ABJ",18,8,4,4,"Concert et retour aux sources."],
  ["s-yous","star","Youssoupha","","rappeur franco-congolais","FR","🎤",1979,0,"CDG","FIH,ABJ,DSS",19,11,4,3,"Concert et rencontres."],
  ["s-kuminga","star","Jonathan","Kuminga","basketteur congolais (NBA)","CD","🏀",2002,0,"SFO","FIH",30,20,5,3,"Camp de basket pour les jeunes à Kinshasa."],
  ["s-ibaka","star","Serge","Ibaka","basketteur hispano-congolais","CG","🏀",1989,0,"MAD","BZV,FIH,CDG",24,13,4,3,"Fondation : camp de basket et dons."],
  ["s-tyson","star","Mike","Tyson","légende de la boxe","US","🥊",1966,0,"LAX","FIH,JNB,FIH,LOS",22,5,4,4,"Conférence et gala de boxe ; visite du stade du « Rumble in the Jungle » de 1974."],
  ["s-drogba","star","Didier","Drogba","légende ivoirienne du football","CI","⚽",1978,0,"ABJ","CDG,LHR,FIH,CMN",15,6,4,4,"Fondation : remise de matériel et match de gala."],
  ["s-etoo","star","Samuel","Eto’o","président de la Fédération camerounaise de football","CM","⚽",1981,0,"DLA","CDG,ABJ,FIH,CMN",16,16,4,4,"Réunion des fédérations et développement du football."],
  ["s-weah","star","George","Weah","Ballon d’or 1995, ancien président du Libéria","LR","⚽",1966,0,"ROB","ABJ,ACC,CDG",24,19,3,4,"Promotion du sport africain."],
  ["s-okocha","star","Jay-Jay","Okocha","légende nigériane du football","NG","⚽",1973,0,"LOS","LHR,ABJ,CDG",22,14,3,3,"Match de gala et rencontre avec les jeunes."],
  ["s-yaya","star","Yaya","Touré","légende ivoirienne du football","CI","⚽",1983,0,"ABJ","CDG,LHR,DXB",21,9,3,3,"Clinique de football pour les jeunes."],
  ["s-mbappe","star","Kylian","Mbappé","attaquant international français","FR","⚽",1998,0,"MAD","CDG,ABJ,FIH",26,7,3,4,"Match caritatif et visite d’un centre de formation."],
  ["s-salah","star","Mohamed","Salah","attaquant égyptien","EG","⚽",1992,0,"MAN","CAI,DXB,LHR",15,11,3,3,"Campagne de promotion et visite d’une académie."],
  ["s-mahrez","star","Riyad","Mahrez","ailier algérien","DZ","⚽",1991,0,"JED","ALG,CDG,LHR",19,13,3,3,"Tournoi de jeunes et conférence de presse."],
  ["s-cr7","star","Cristiano","Ronaldo","attaquant portugais","PT","⚽",1985,0,"RUH","LIS,MAD,DXB",17,8,3,3,"Opération marketing et rencontre avec les supporters."],
  ["s-messi","star","Lionel","Messi","attaquant argentin (Inter Miami)","AR","⚽",1987,0,"MIA","EZE,BCN,JFK",21,15,3,3,"Match de gala et inauguration d’un terrain."],
  ["s-burna","star","Burna","Boy","artiste nigérian","NG","🎤",1991,0,"LOS","LHR,ACC,FIH,JNB",15,7,4,4,"Tournée africaine et concert à guichets fermés."],
  ["s-wizkid","star","Wizkid","","artiste nigérian","NG","🎵",1990,0,"LOS","LHR,DXB,FIH",16,11,4,4,"Concert et lancement d’un album."],
  ["s-davido","star","Davido","","artiste nigérian","NG","🎤",1992,0,"LOS","ACC,CDG,FIH",18,3,4,4,"Showcase et événement caritatif."],
  ["s-tems","star","Tems","","auteure-compositrice nigériane","NG","🎶",1995,1,"LOS","LHR,CDG,JNB",21,17,3,3,"Concert et cérémonie de remise de prix."],
  ["s-aya","star","Aya","Nakamura","chanteuse française","FR","🎤",1995,1,"CDG","ABJ,BKO,FIH,DSS",18,12,3,4,"Concert et tournée africaine."],
  ["s-youssou","star","Youssou","N’Dour","chanteur sénégalais","SN","🎤",1959,0,"DSS","CDG,CMN,FIH",17,10,4,5,"Concert et rencontres culturelles."],
  ["s-kidjo","star","Angélique","Kidjo","chanteuse béninoise","BJ","🎤",1960,1,"CDG","COO,ABJ,FIH",20,14,3,4,"Masterclass de musique et gala de bienfaisance."],
  ["s-diamond","star","Diamond","Platnumz","artiste tanzanien","TZ","🎤",1989,0,"DAR","NBO,ADD,FIH",19,13,4,4,"Tournée régionale et concert."],
  ["s-bey","star","Beyoncé","","artiste américaine","US","🎤",1981,1,"JFK","JNB,LOS,CDG,LHR",32,24,3,6,"Tournée mondiale : étape et concert."],
  ["s-will","star","Will","Smith","acteur et producteur américain","US","🎬",1968,0,"LAX","FIH,CDG,LHR",22,8,4,4,"Tournage d’un long-métrage."],
  ["s-idris","star","Idris","Elba","acteur britannique","GB","🎬",1972,0,"LHR","CDG,ACC,FRT",24,12,3,3,"Festival du film et avant-première."],
  ["s-omar","star","Omar","Sy","acteur français","FR","🎬",1978,0,"CDG","DSS,ABJ,LAX",23,15,3,3,"Tournage et festival de cinéma."],
  ["s-naomi","star","Naomi","Campbell","mannequin britannique","GB","👗",1970,1,"LHR","CDG,CPT,LOS",29,18,3,3,"Semaine de la mode et défilé de charité."],
  ["s-serena","star","Serena","Williams","championne de tennis","US","🎾",1981,1,"MIA","JFK,CDG,LHR",27,9,3,3,"Exhibition et clinique de tennis."],
  ["s-lebron","star","LeBron","James","basketteur américain","US","🏀",1984,0,"LAX","FIH,CDG,MIA",25,5,3,4,"Match d’exhibition et visite d’un centre de jeunes."],
  ["s-swift","star","Taylor","Swift","chanteuse américaine","US","🎤",1989,1,"JFK","LHR,SYD,HND,LAX,MIA",34,11,3,6,"Concert et rencontre avec la presse."],
  ["s-rihanna","star","Rihanna","","chanteuse et femme d’affaires barbadienne","BB","🎤",1988,1,"LAX","LHR,CDG,JFK,DXB",28,6,3,5,"Lancement d’une collection de mode et de beauté."],
  ["s-drake","star","Drake","","rappeur canadien","CA","🎤",1986,0,"YYZ","LHR,LAX,MIA,DXB",25,14,3,5,"Concert et soirée privée."],
  ["s-sheeran","star","Ed","Sheeran","chanteur britannique","GB","🎸",1991,0,"LHR","JFK,SYD,DEL,JNB,SIN",30,4,3,4,"Concert d’une tournée mondiale."],
  ["s-shakira","star","Shakira","","chanteuse colombienne","CO","🎤",1977,1,"MIA","MEX,MAD,BCN,EZE,GRU",27,18,3,5,"Concert et tournage d’un clip."],
  ["s-bolt","star","Usain","Bolt","octuple champion olympique de sprint","JM","🏃",1986,0,"KIN","LHR,JFK,NBO,HND",26,10,3,3,"Meeting d’athlétisme et rencontre avec les jeunes."],
  ["s-kipchoge","star","Eliud","Kipchoge","double champion olympique du marathon","KE","🏃",1984,0,"NBO","LHR,FRA,HND,JFK,ADD",24,8,4,2,"Marathon et clinique de course pour les jeunes."],
  ["s-federer","star","Roger","Federer","légende du tennis","CH","🎾",1981,0,"ZRH","LHR,JFK,CPT,HND,SIN",29,16,3,3,"Fondation Roger Federer : éducation en Afrique australe."],
  ["s-hamilton","star","Lewis","Hamilton","pilote de Formule 1, septuple champion du monde","GB","🏎️",1985,0,"NCE","LHR,DXB,SIN,MIA,GRU",20,3,4,4,"Événements des partenaires et rencontre avec les fans."],
  ["s-curry","star","Stephen","Curry","basketteur américain","US","🏀",1988,0,"SFO","HND,PVG,LHR,CDG",31,22,3,4,"Tournée de promotion et clinique de basket."],
  ["s-riner","star","Teddy","Riner","judoka français","FR","🥋",1989,0,"CDG","FIH,ABJ,DSS",26,16,3,3,"Stage de judo et rencontre avec les jeunes."],

  // ============ INVESTISSEURS ============
  ["i-arnault","inv","Bernard","Arnault","PDG de LVMH","FR","💼",1949,0,"CDG","JFK,HND,PVG,DXB,LHR",23,7,3,4,"Visite des boutiques et rencontres avec des partenaires."],
  ["i-musk","inv","Elon","Musk","PDG de Tesla et de SpaceX","US","💼",1971,0,"AUS","LAX,PVG,FRA,LHR,DXB",26,12,2,4,"Usines Tesla et accords Starlink."],
  ["i-ambani","inv","Mukesh","Ambani","président de Reliance Industries","IN","💼",1957,0,"BOM","DXB,LHR,JFK,SIN,DEL",22,5,3,4,"Négociations industrielles et énergétiques."],
  ["i-rupert","inv","Johann","Rupert","président du groupe Richemont","ZA","💼",1950,0,"CPT","JNB,GVA,LHR,DXB",27,15,3,3,"Conseil d’administration et visite des maisons du groupe."],
  ["i-sawiris","inv","Nassef","Sawiris","homme d’affaires égyptien","EG","💼",1961,0,"CAI","LHR,AMS,DXB,LOS",24,19,3,3,"Investissements industriels et sportifs."],
  ["i-dan","inv","Aliko","Dangote","industriel nigérian","NG","💼",1957,0,"LOS","ABV,ADD,FIH,LHR",17,4,4,3,"Projets industriels et négociations avec l’État."],
  ["i-mo","inv","Mo","Ibrahim","homme d’affaires et philanthrope","GB","💼",1946,0,"LHR","ADD,FIH,NBO",21,12,3,3,"Fondation Mo Ibrahim : prix de la gouvernance."],
  ["i-strive","inv","Strive","Masiyiwa","entrepreneur zimbabwéen","ZW","💼",1961,0,"LHR","JNB,HRE,FIH,NBO",19,8,3,3,"Déploiement de la fibre optique et d’un centre de données."],
  ["i-tony","inv","Tony","Elumelu","banquier nigérian","NG","💼",1963,0,"LOS","ABV,CDG,FIH,LHR",23,10,3,3,"Programme d’appui aux jeunes entrepreneurs africains."],
  ["i-gates","inv","Bill","Gates","coprésident de la Fondation Gates","US","💼",1955,0,"SEA","ADD,NBO,LOS,JNB",30,14,3,4,"Fondation Gates : santé, vaccins et agriculture."],
  ["i-jaber","inv","Sultan","Al Jaber","PDG d’ADNOC et président de Masdar","AE","💼",1973,0,"AUH","FIH,NBO,ADD,JNB",22,19,3,3,"Énergie et investissements en Afrique."],
  ["i-dewji","inv","Mohammed","Dewji","homme d’affaires tanzanien","TZ","💼",1975,0,"DAR","NBO,JNB,DXB,FIH",24,7,3,3,"Investissements industriels régionaux."]
];
// effectifs réels (saison 2025-2026) : [nom complet, année de naissance, poste] — l'entraîneur à part
const VIP_ROSTER={
  "t-cd":{coach:["Sébastien Desabre",1976],p:[["Lionel Mpasi",1994,"gardien de but"],["Dimitry Bertaud",1998,"gardien de but"],["Chancel Mbemba",1994,"capitaine · défenseur central"],["Axel Tuanzebe",1997,"défenseur central"],["Dylan Batubinsika",1996,"défenseur central"],["Aaron Wan-Bissaka",1997,"latéral droit"],["Gédéon Kalulu",1997,"latéral droit"],["Arthur Masuaku",1993,"latéral gauche"],["Charles Pickel",1997,"milieu défensif"],["Samuel Moutoussamy",1996,"milieu"],["Edo Kayembe",1998,"milieu"],["Noah Sadiki",2004,"milieu"],["Gaël Kakuta",1991,"milieu offensif"],["Théo Bongonda",1995,"ailier"],["Meschack Elia",1997,"ailier"],["Nathanaël Mbuku",2002,"ailier"],["Yoane Wissa",1996,"attaquant"],["Cédric Bakambu",1991,"attaquant"],["Fiston Mayele",1994,"attaquant"],["Simon Banza",1996,"attaquant"]]},
  "t-fr":{coach:["Didier Deschamps",1968],p:[["Mike Maignan",1995,"gardien de but"],["Brice Samba",1994,"gardien de but"],["Jules Koundé",1998,"latéral droit"],["William Saliba",2001,"défenseur central"],["Dayot Upamecano",1998,"défenseur central"],["Ibrahima Konaté",1999,"défenseur central"],["Theo Hernández",1997,"latéral gauche"],["Lucas Digne",1993,"latéral gauche"],["Aurélien Tchouaméni",2000,"milieu"],["Adrien Rabiot",1995,"milieu"],["Manu Koné",2001,"milieu"],["Eduardo Camavinga",2002,"milieu"],["Michael Olise",2001,"ailier"],["Ousmane Dembélé",1997,"ailier"],["Désiré Doué",2005,"ailier"],["Bradley Barcola",2002,"ailier"],["Rayan Cherki",2003,"milieu offensif"],["Kylian Mbappé",1998,"capitaine · attaquant"],["Hugo Ekitike",2002,"attaquant"],["Marcus Thuram",1997,"attaquant"]]},
  "t-ma":{coach:["Walid Regragui",1975],p:[["Yassine Bounou",1991,"gardien de but"],["Achraf Hakimi",1998,"capitaine · latéral droit"],["Noussair Mazraoui",1997,"latéral"],["Nayef Aguerd",1996,"défenseur central"],["Romain Saïss",1990,"défenseur central"],["Sofyan Amrabat",1996,"milieu défensif"],["Azzedine Ounahi",2000,"milieu"],["Bilal El Khannouss",2004,"milieu offensif"],["Brahim Díaz",1999,"milieu offensif"],["Abde Ezzalzouli",2001,"ailier"],["Youssef En-Nesyri",1997,"attaquant"],["Ayoub El Kaabi",1993,"attaquant"]]},
  "t-sn":{coach:["Pape Thiaw",1981],p:[["Édouard Mendy",1992,"gardien de but"],["Kalidou Koulibaly",1991,"capitaine · défenseur central"],["Moussa Niakhaté",1996,"défenseur central"],["Abdou Diallo",1996,"défenseur"],["Idrissa Gana Gueye",1989,"milieu"],["Pape Matar Sarr",2002,"milieu"],["Lamine Camara",2004,"milieu"],["Pape Gueye",1999,"milieu"],["Habib Diarra",2004,"milieu"],["Sadio Mané",1992,"attaquant"],["Ismaïla Sarr",1998,"ailier"],["Iliman Ndiaye",2000,"ailier"],["Nicolas Jackson",2001,"attaquant"]]},
  "t-ci":{coach:["Emerse Faé",1984],p:[["Yahia Fofana",2000,"gardien de but"],["Odilon Kossounou",2001,"défenseur central"],["Evan Ndicka",1999,"défenseur central"],["Ghislain Konan",1995,"latéral gauche"],["Franck Kessié",1996,"capitaine · milieu"],["Seko Fofana",1995,"milieu"],["Ibrahim Sangaré",1997,"milieu"],["Simon Adingra",2002,"ailier"],["Amad Diallo",2002,"ailier"],["Oumar Diakité",2003,"ailier"],["Nicolas Pépé",1995,"ailier"],["Sébastien Haller",1994,"attaquant"]]},
  "t-ng":{coach:["Éric Chelle",1977],p:[["Stanley Nwabali",1996,"gardien de but"],["Calvin Bassey",1999,"défenseur"],["Ola Aina",1996,"latéral"],["Wilfred Ndidi",1996,"milieu"],["Alex Iwobi",1996,"milieu"],["Frank Onyeka",1998,"milieu"],["Ademola Lookman",1997,"ailier"],["Samuel Chukwueze",1999,"ailier"],["Moses Simon",1995,"ailier"],["Victor Osimhen",1998,"attaquant"]]},
  "t-dz":{coach:["Vladimir Petković",1963],p:[["Anthony Mandrea",1996,"gardien de but"],["Aïssa Mandi",1991,"défenseur"],["Ramy Bensebaini",1995,"latéral gauche"],["Rayan Aït-Nouri",2001,"latéral gauche"],["Ismaël Bennacer",1997,"milieu"],["Houssem Aouar",1998,"milieu"],["Riyad Mahrez",1991,"capitaine · ailier"],["Mohamed Amoura",2000,"attaquant"],["Amine Gouiri",2000,"attaquant"],["Baghdad Bounedjah",1991,"attaquant"]]},
  "t-tn":{coach:["Sami Trabelsi",1968],p:[["Aymen Dahmen",1997,"gardien de but"],["Montassar Talbi",1998,"défenseur central"],["Ali Abdi",1993,"latéral"],["Ellyes Skhiri",1995,"milieu"],["Aïssa Laïdouni",1996,"milieu"],["Hannibal Mejbri",2003,"milieu"],["Naïm Sliti",1992,"ailier"],["Youssef Msakni",1990,"attaquant"]]},
  "t-gh":{coach:["Otto Addo",1975],p:[["Lawrence Ati-Zigi",1996,"gardien de but"],["Mohammed Salisu",1999,"défenseur central"],["Alexander Djiku",1994,"défenseur central"],["Thomas Partey",1993,"milieu"],["Mohammed Kudus",2000,"ailier"],["Antoine Semenyo",2000,"ailier"],["Kamaldeen Sulemana",2002,"ailier"],["Jordan Ayew",1991,"attaquant"],["Iñaki Williams",1994,"attaquant"]]},
  "t-za":{coach:["Hugo Broos",1952],p:[["Ronwen Williams",1992,"capitaine · gardien de but"],["Khuliso Mudau",1995,"latéral droit"],["Aubrey Modiba",1995,"latéral gauche"],["Teboho Mokoena",1997,"milieu"],["Themba Zwane",1989,"milieu offensif"],["Oswin Appollis",2001,"ailier"],["Percy Tau",1994,"attaquant"],["Lyle Foster",2000,"attaquant"]]},
  "t-cm":{p:[["André Onana",1996,"gardien de but"],["Christopher Wooh",2001,"défenseur central"],["André-Frank Zambo Anguissa",1995,"milieu"],["Carlos Baleba",2004,"milieu"],["Bryan Mbeumo",1999,"attaquant"],["Karl Toko Ekambi",1992,"attaquant"],["Vincent Aboubakar",1992,"attaquant"]]},
  "t-ml":{coach:["Tom Saintfiet",1973],p:[["Hamari Traoré",1992,"latéral droit"],["Yves Bissouma",1996,"milieu"],["Amadou Haidara",1998,"milieu"],["Kamory Doumbia",2003,"milieu offensif"],["Lassine Sinayoko",1999,"attaquant"]]},
  "t-bf":{p:[["Hervé Koffi",1996,"gardien de but"],["Issoufou Dayo",1991,"défenseur central"],["Edmond Tapsoba",1999,"défenseur central"],["Bertrand Traoré",1995,"ailier"],["Dango Ouattara",2002,"ailier"]]},
  "t-bj":{coach:["Gernot Rohr",1953],p:[["Sessi D’Almeida",1995,"milieu"],["Jodel Dossou",1992,"ailier"],["Tosin Aiyegun",1998,"attaquant"],["Steve Mounié",1994,"attaquant"]]},
  "t-gn":{p:[["Naby Keïta",1995,"milieu"],["Serhou Guirassy",1996,"attaquant"]]},
  "t-zm":{p:[["Fashion Sakala",1997,"attaquant"],["Patson Daka",1998,"attaquant"]]},
  "t-zw":{p:[["Khama Billiat",1990,"milieu offensif"],["Marvelous Nakamba",1994,"milieu"]]},
  "t-ar":{coach:["Lionel Scaloni",1978],p:[["Emiliano Martínez",1992,"gardien de but"],["Cristian Romero",1998,"défenseur central"],["Nicolás Otamendi",1988,"défenseur central"],["Rodrigo De Paul",1994,"milieu"],["Alexis Mac Allister",1998,"milieu"],["Enzo Fernández",2001,"milieu"],["Lionel Messi",1987,"capitaine · attaquant"],["Julián Álvarez",2000,"attaquant"],["Lautaro Martínez",1997,"attaquant"]]},
  "t-br":{coach:["Carlo Ancelotti",1959],p:[["Alisson",1992,"gardien de but"],["Marquinhos",1994,"capitaine · défenseur central"],["Casemiro",1992,"milieu"],["Bruno Guimarães",1997,"milieu"],["Raphinha",1996,"ailier"],["Vinícius Júnior",2000,"ailier"],["Rodrygo",2001,"attaquant"],["Estêvão",2007,"ailier"]]},
  "t-be":{coach:["Rudi Garcia",1964],p:[["Thibaut Courtois",1992,"gardien de but"],["Amadou Onana",2001,"milieu"],["Youri Tielemans",1997,"milieu"],["Kevin De Bruyne",1991,"milieu offensif"],["Jérémy Doku",2002,"ailier"],["Leandro Trossard",1994,"ailier"],["Charles De Ketelaere",2001,"attaquant"],["Romelu Lukaku",1993,"attaquant"]]},
  "t-en":{coach:["Thomas Tuchel",1973],p:[["Jordan Pickford",1994,"gardien de but"],["John Stones",1994,"défenseur central"],["Declan Rice",1999,"milieu"],["Jude Bellingham",2003,"milieu offensif"],["Phil Foden",2000,"milieu offensif"],["Bukayo Saka",2001,"ailier"],["Harry Kane",1993,"capitaine · attaquant"]]},
  "t-pt":{coach:["Roberto Martínez",1973],p:[["Rúben Dias",1997,"défenseur central"],["Vitinha",2000,"milieu"],["João Neves",2004,"milieu"],["Bruno Fernandes",1994,"milieu offensif"],["Bernardo Silva",1994,"milieu offensif"],["Rafael Leão",1999,"ailier"],["Cristiano Ronaldo",1985,"capitaine · attaquant"]]},
  "t-es":{coach:["Luis de la Fuente",1961],p:[["Unai Simón",1997,"gardien de but"],["Rodri",1996,"milieu"],["Pedri",2002,"milieu"],["Dani Olmo",1998,"milieu offensif"],["Lamine Yamal",2007,"ailier"],["Nico Williams",2002,"ailier"],["Mikel Oyarzabal",1997,"attaquant"]]},
  "c-psg":{coach:["Luis Enrique",1970],p:[["Lucas Chevalier",2001,"gardien de but"],["Marquinhos",1994,"capitaine · défenseur central"],["Achraf Hakimi",1998,"latéral droit"],["Nuno Mendes",2002,"latéral gauche"],["Willian Pacho",2001,"défenseur central"],["Vitinha",2000,"milieu"],["João Neves",2004,"milieu"],["Warren Zaïre-Emery",2006,"milieu"],["Fabián Ruiz",1996,"milieu"],["Ousmane Dembélé",1997,"attaquant"],["Khvicha Kvaratskhelia",2001,"ailier"],["Désiré Doué",2005,"ailier"],["Bradley Barcola",2002,"ailier"],["Gonçalo Ramos",2001,"attaquant"]]},
  "c-rm":{p:[["Thibaut Courtois",1992,"gardien de but"],["Dani Carvajal",1992,"latéral droit"],["Trent Alexander-Arnold",1998,"latéral droit"],["Éder Militão",1998,"défenseur central"],["Antonio Rüdiger",1993,"défenseur central"],["Federico Valverde",1998,"milieu"],["Aurélien Tchouaméni",2000,"milieu"],["Jude Bellingham",2003,"milieu offensif"],["Arda Güler",2005,"milieu offensif"],["Vinícius Júnior",2000,"ailier"],["Rodrygo",2001,"ailier"],["Kylian Mbappé",1998,"attaquant"]]},
  "c-fcb":{coach:["Hansi Flick",1965],p:[["Joan García",2001,"gardien de but"],["Jules Koundé",1998,"latéral droit"],["Ronald Araújo",1999,"défenseur central"],["Pau Cubarsí",2007,"défenseur central"],["Frenkie de Jong",1997,"milieu"],["Pedri",2002,"milieu"],["Gavi",2004,"milieu"],["Lamine Yamal",2007,"ailier"],["Raphinha",1996,"ailier"],["Marcus Rashford",1997,"ailier"],["Robert Lewandowski",1988,"attaquant"]]},
  "c-liv":{coach:["Arne Slot",1978],p:[["Alisson",1992,"gardien de but"],["Virgil van Dijk",1991,"capitaine · défenseur central"],["Ibrahima Konaté",1999,"défenseur central"],["Alexis Mac Allister",1998,"milieu"],["Ryan Gravenberch",2002,"milieu"],["Dominik Szoboszlai",2000,"milieu"],["Florian Wirtz",2003,"milieu offensif"],["Mohamed Salah",1992,"ailier"],["Cody Gakpo",1999,"ailier"],["Alexander Isak",1999,"attaquant"],["Hugo Ekitike",2002,"attaquant"]]},
  "c-mci":{coach:["Pep Guardiola",1971],p:[["Gianluigi Donnarumma",1999,"gardien de but"],["Rúben Dias",1997,"défenseur central"],["Rodri",1996,"milieu"],["Tijjani Reijnders",1998,"milieu"],["Bernardo Silva",1994,"milieu offensif"],["Phil Foden",2000,"milieu offensif"],["Rayan Cherki",2003,"milieu offensif"],["Erling Haaland",2000,"attaquant"]]},
  "c-bay":{coach:["Vincent Kompany",1986],p:[["Manuel Neuer",1986,"gardien de but"],["Dayot Upamecano",1998,"défenseur central"],["Joshua Kimmich",1995,"milieu"],["Jamal Musiala",2003,"milieu offensif"],["Michael Olise",2001,"ailier"],["Luis Díaz",1997,"ailier"],["Harry Kane",1993,"attaquant"]]},
  "c-int":{coach:["Cristian Chivu",1980],p:[["Yann Sommer",1988,"gardien de but"],["Nicolò Barella",1997,"milieu"],["Hakan Çalhanoğlu",1994,"milieu"],["Marcus Thuram",1997,"attaquant"],["Lautaro Martínez",1997,"capitaine · attaquant"]]},
  "c-mil":{coach:["Massimiliano Allegri",1967],p:[["Mike Maignan",1995,"gardien de but"],["Luka Modrić",1985,"milieu"],["Christian Pulisic",1998,"ailier"],["Rafael Leão",1999,"ailier"]]},
  "c-nas":{coach:["Jorge Jesus",1954],p:[["Sadio Mané",1992,"ailier"],["João Félix",1999,"attaquant"],["Cristiano Ronaldo",1985,"capitaine · attaquant"]]},
  "c-hil":{coach:["Simone Inzaghi",1976],p:[["Kalidou Koulibaly",1991,"défenseur central"],["Theo Hernández",1997,"latéral gauche"],["Rúben Neves",1997,"milieu"],["Darwin Núñez",1999,"attaquant"]]},
  "c-fla":{coach:["Filipe Luís",1985],p:[]}
};
// chefs d'État et de gouvernement en exercice (fin 2025) — visites officielles à Kinshasa, dans leur avion présidentiel
// [code pays, titre, nom, année de naissance, couleurs de l'avion (dérive, bande), fin de validité AAAA-MM-JJ (élection ou fin de mandat)]
const VIP_STATE=[
  ["AO","président de la République d’Angola","João Lourenço",1954,["#cc092f","#000000"],"2027-08-31"],
  ["CG","président de la République du Congo","Denis Sassou-Nguesso",1943,["#009543","#fbde4a"],"2026-03-20"],
  ["ZA","président de la République d’Afrique du Sud","Cyril Ramaphosa",1952,["#007a4d","#ffb612"]],
  ["KE","président de la République du Kenya","William Ruto",1966,["#006600","#bb0000"],"2027-08-08"],
  ["TZ","présidente de la République unie de Tanzanie","Samia Suluhu Hassan",1960,["#1eb53a","#00a3dd"]],
  ["BI","président de la République du Burundi","Évariste Ndayishimiye",1968,["#ce1126","#1eb53a"]],
  ["ZM","président de la République de Zambie","Hakainde Hichilema",1962,["#198a00","#ef7d00"],"2026-08-12"],
  ["NG","président de la République fédérale du Nigeria","Bola Tinubu",1952,["#008751","#ffffff"],"2027-02-15"],
  ["SN","président de la République du Sénégal","Bassirou Diomaye Faye",1980,["#00853f","#fdef42"]],
  ["CI","président de la République de Côte d’Ivoire","Alassane Ouattara",1942,["#f77f00","#009e60"]],
  ["CM","président de la République du Cameroun","Paul Biya",1933,["#007a5e","#ce1126"]],
  ["GA","président de la République gabonaise","Brice Clotaire Oligui Nguema",1975,["#009e60","#fcd116"]],
  ["CF","président de la République centrafricaine","Faustin-Archange Touadéra",1957,["#003082","#289728"]],
  ["TD","président de la République du Tchad","Mahamat Idriss Déby Itno",1984,["#002664","#fecb00"]],
  ["GH","président de la République du Ghana","John Dramani Mahama",1958,["#ce1126","#006b3f"]],
  ["EG","président de la République arabe d’Égypte","Abdel Fattah al-Sissi",1954,["#ce1126","#000000"]],
  ["MA","roi du Maroc","Mohammed VI",1963,["#c1272d","#006233"]],
  ["ET","Premier ministre d’Éthiopie","Abiy Ahmed",1976,["#078930","#fcdd09"],"2026-06-01"],
  ["TG","président du Conseil des ministres du Togo","Faure Gnassingbé",1966,["#006a4e","#ffce00"]],
  ["MZ","président de la République du Mozambique","Daniel Chapo",1977,["#007168","#fce100"]],
  ["NA","présidente de la République de Namibie","Netumbo Nandi-Ndaitwah",1952,["#003580","#d21034"]],
  ["BW","président de la République du Botswana","Duma Boko",1969,["#75aadb","#000000"]],
  ["ZW","président de la République du Zimbabwe","Emmerson Mnangagwa",1942,["#319208","#ffd200"]],
  ["FR","président de la République française","Emmanuel Macron",1977,["#002395","#ed2939"],"2027-05-13"],
  ["BE","roi des Belges","Philippe",1960,["#000000","#fdda24"]],
  ["QA","émir du Qatar","Tamim ben Hamad Al Thani",1980,["#8a1538","#ffffff"]],
  ["AE","président des Émirats arabes unis","Mohammed ben Zayed",1961,["#00732f","#ff0000"]],
  ["TR","président de la République de Turquie","Recep Tayyip Erdoğan",1954,["#e30a17","#ffffff"]],
  ["US","président des États-Unis","Donald Trump",1946,["#3c3b6e","#b22234"],"2029-01-20"]
];
const VIP_TSH=["CD","président de la République démocratique du Congo","Félix Antoine Tshisekedi",1963,["#007fff","#f7d618"]];
const VIP_DAY=86400000;
const vipYmd=s=>{ const [y,m,d]=String(s).split('-').map(Number); return Date.UTC(y,m-1,d); };
const VIP_LIST=VIP_RAW.map(a=>({id:a[0],type:a[1],first:a[2],last:a[3],role:a[4],nat:a[5],av:a[6],by:a[7]||0,fem:!!a[8],home:a[9],dests:String(a[10]).split(','),cyc:a[11],off:a[12],stay:a[13],g:a[14]||0,note:a[15]||'',until:a[16]?vipYmd(a[16]):0,
  roster:VIP_ROSTER[a[0]]||null}));
const VIP_BY_ID={}; for(const P of VIP_LIST) VIP_BY_ID[P.id]=P;
function vipFlag(cc){ try{ return String.fromCodePoint(...[...String(cc||'CD').toUpperCase()].map(c=>127397+c.charCodeAt(0))); }catch(e){ return '🏳️'; } }
const vipName=P=>(P.first+' '+P.last).trim();
// --- compétitions RÉELLES (dates officielles) ---------------------------------
const VIP_MA=new Set(['CMN','RAK','RBA','AGA','FEZ','TNG','OUD','NDR']);
const VIP_NA=new Set(['JFK','EWR','MIA','ATL','DFW','IAH','LAX','SFO','SEA','BOS','PHL','MCI','YYZ','YVR','YUL','MEX','GDL','MTY']);
const VIP_CAN25={from:vipYmd('2025-12-21'),to:vipYmd('2026-01-18'),cc:new Set(['MA','CD','SN','CI','NG','DZ','TN','EG','CM','ZA','ML','BF','BJ','AO','ZM','ZW','MZ','GQ','GA','UG','SD','TZ','BW','KM']),lab:'la CAN 2025 au Maroc (21 décembre 2025 – 18 janvier 2026)'};
// qualifiés pour la Coupe du monde 2026 (dont la RD Congo : barrage intercontinental gagné 1-0 contre la Jamaïque, 31 mars 2026, à Guadalajara)
const VIP_CDM26={from:vipYmd('2026-06-11'),to:vipYmd('2026-07-19'),cc:new Set(['CD','FR','MA','SN','CI','DZ','TN','GH','ZA','EG','CV','AR','BR','GB','PT','ES','BE','DE','NL','HR','NO','CH','AT','JP','KR','IR','AU','SA','QA','JO','UZ','UY','CO','EC','PY','NZ','US','CA','MX']),lab:'la Coupe du monde 2026 (États-Unis, Canada, Mexique · 11 juin – 19 juillet)'};
const vipYouth=P=>/U2[03]/.test(P.first)||/féminine/.test(P.role);
// mode de la période : compétition à laquelle l'équipe participe vraiment, sinon rien
function vipCompMode(P,day){ const t=day*VIP_DAY; if(P.type!=='team'||vipYouth(P)) return null;
  if(t>=VIP_CAN25.from-8*VIP_DAY&&t<=VIP_CAN25.to+2*VIP_DAY&&VIP_CAN25.cc.has(P.nat)) return {k:'can',set:VIP_MA,lab:VIP_CAN25.lab};
  if(t>=VIP_CDM26.from-14*VIP_DAY&&t<=VIP_CDM26.to+3*VIP_DAY&&VIP_CDM26.cc.has(P.nat)) return {k:'cdm',set:VIP_NA,lab:VIP_CDM26.lab};
  return null; }
// pourquoi le groupe voyage, selon la date et le trajet (jamais une compétition inventée)
function vipWhy(P,day,from,to){ const M=vipCompMode(P,day);
  if(M&&(M.set.has(from)||M.set.has(to))) return M.lab;
  if(P.type==='team') return vipYouth(P)?'un tournoi international':'un rassemblement et un match international';
  if(P.type==='club'){ const m=new Date(day*VIP_DAY).getUTCMonth(); if(m===6) return 'la préparation d’avant-saison';
    return /CD|CI|MA|EG|TN|ZA|TZ/.test(P.nat)?'un match de championnat ou de compétition africaine':P.nat==='SA'?'un match de championnat ou de compétition asiatique':P.nat==='BR'?'un match de championnat ou de Copa Libertadores':'un match de championnat ou de compétition européenne'; }
  return ''; }
// --- les vols : liaisons existantes et vols du jour --------------------------------
const _vipRt=new Map(), _vipRA=new Map(); let _vipSig='';
function vipSync(){ let n=0; try{ for(const R of (typeof S!=='undefined'&&S&&S.rivals)||[]) n+=(R.routes||[]).length*31+1; }catch(e){} const sig=((typeof S!=='undefined'&&S&&S.company&&S.company.code)||'')+'|'+n;
  if(sig!==_vipSig){ _vipSig=sig; _vipRt.clear(); _vipRA.clear(); _vipTrip.clear(); _vipDayMap.clear(); try{ _manC.clear(); }catch(e){} }   /* réseau changé : les manifestes déjà calculés sont refaits avec le nouveau planning */ }
function vipRoutesAt(a){ let L=_vipRA.get(a); if(!L){ L=typeof rivRoutesAt==='function'?rivRoutesAt(a):[]; _vipRA.set(a,L); if(_vipRA.size>300) _vipRA.delete(_vipRA.keys().next().value); } return L; }
function vipHasRoute(a,b){ const k=a+'|'+b; if(_vipRt.has(k)) return _vipRt.get(k); let ok=false;
  try{ ok=vipRoutesAt(a).some(([R,r])=>(r.a===a&&r.b===b)||(r.b===a&&r.a===b)); }catch(e){}
  _vipRt.set(k,ok); return ok; }
// tous les vols réguliers de a vers b qui partent ce jour-là (jour UTC)
function vipFlightsOn(a,b,day){ const out=[], t0=day*VIP_DAY, t1=t0+VIP_DAY; if(typeof rivRoutesAt!=='function'||typeof rivalSched!=='function'||typeof rivTimes!=='function') return out;
  for(const [R,r] of vipRoutesAt(a)){ const dir=r.a===a&&r.b===b?'AB':r.b===a&&r.a===b?'BA':null; if(!dir) continue; const K=rivalSched(r); if(!K) continue;
    for(let i=0;i<K.nP;i++){ const c0=Math.floor((t0-K.anchors[i])/K.P)-1; for(let c=c0;c<=c0+Math.ceil(VIP_DAY/K.P)+2;c++){ if(typeof rivOps==='function'&&!rivOps(K,r,i,c)) continue; const tt=rivTimes(K,r,i,dir,c); if(!(tt.P>=t0&&tt.P<t1)) continue;
      out.push({R,r,i,dir,cyc:c,P:tt.P,arr:tt.arr,from:a,to:b,key:(R.code||'')+r.a+r.b+i+dir+c,fn:(r.c||R.code||'')+(100+hashStr(r.a+r.b+i+dir)%800)}); } } }   /* horaires seuls : pas d'avion créé pour rien */
  return out; }
const vipH=s=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; };
function vipPick(list,seed){ let best=null, bh=1e18; for(const f of list){ const h=vipH(seed+'|'+f.key); if(h<bh){ bh=h; best=f; } } return best; }
// --- le calendrier des voyages ---------------------------------------------------
const VIP_HUBS=['CDG','BRU','ADD','IST','DXB','DOH','NBO','JNB','CMN','LHR','AMS','FRA','CAI','AUH','MAD','JFK'];
// trajet de a vers b à partir du jour d : vol direct, sinon une correspondance (2 à 9 h d'attente au hub)
function vipPath(a,b,d,seed){
  if(vipHasRoute(a,b)){ for(let e=0;e<=1;e++){ const f=vipPick(vipFlightsOn(a,b,d+e),seed); if(f) return [f]; } return null; }
  for(const h of VIP_HUBS){ if(h===a||h===b||!vipHasRoute(a,h)||!vipHasRoute(h,b)) continue;
    for(let e=0;e<=1;e++){ const f1=vipPick(vipFlightsOn(a,h,d+e),seed+h); if(!f1) continue; const lo=f1.arr+2*3600000, hi=f1.arr+9*3600000;
      const c=[...vipFlightsOn(h,b,Math.floor(lo/VIP_DAY)),...(Math.floor(hi/VIP_DAY)!==Math.floor(lo/VIP_DAY)?vipFlightsOn(h,b,Math.floor(hi/VIP_DAY)):[])].filter(f=>f.P>=lo&&f.P<=hi);
      const f2=vipPick(c,seed+h+'2'); if(f2) return [f1,f2]; } }
  return null; }
// voyage j d'une personnalité : aller le jour off+j*cyc (de sa ville vers une de ses destinations), retour stay jours plus tard
const _vipTrip=new Map();
function vipTrip(P,j){ const k=P.id+'|'+j; if(_vipTrip.has(k)) return _vipTrip.get(k);
  const d0=P.off+j*P.cyc, t0=d0*VIP_DAY; let T=null;
  if(!(P.until&&t0>P.until)){
    const M=vipCompMode(P,d0); let dests=P.dests.slice();
    if(M){ const md=[...M.set].filter(c=>vipHasRoute(P.home,c)); if(md.length) dests=md; }
    else if(P.nat!=='CD'&&P.home!=='FIH'&&P.id!=='s-tyson'&&dests.length>1&&vipH(k+'|fih')%3) dests=dests.filter(c=>c!=='FIH');   /* le monde entier, pas seulement Kinshasa : les étrangers n'y passent qu'un voyage sur trois */
    const rot=vipH(k)%Math.max(1,dests.length);
    for(let q=0;q<dests.length&&!T;q++){ const to=dests[(rot+q)%dests.length]; if(to===P.home) continue;
      const go=vipPath(P.home,to,d0,k+'go'); if(!go) continue; const arr=go[go.length-1].arr;
      const back=vipPath(to,P.home,Math.max(d0+P.stay,Math.floor(arr/VIP_DAY)+1),k+'back'); if(!back||back[0].P<arr+12*3600000) continue;
      T={P,j,from:P.home,to,go:go[0],back:back[back.length-1],legs:[...go.map(f=>({f,kind:'go'})),...back.map(f=>({f,kind:'back'}))],why:vipWhy(P,d0,P.home,to)}; } }
  _vipTrip.set(k,T);
  if(T&&P.type!=='team'&&P.type!=='club'&&vipBusy(vipName(P),T)){ T=null; _vipTrip.set(k,null); }   /* déjà en déplacement avec son club ou sa sélection */
  if(_vipTrip.size>6000) _vipTrip.delete(_vipTrip.keys().next().value); return T; }
// une même personne (joueur d'un club et de sa sélection, vedette…) n'est jamais dans deux voyages à la fois
const _vipWho=new Map();
function vipPersons(){ if(_vipWho.size) return _vipWho; for(const P of VIP_LIST){ const add=n=>{ if(!_vipWho.has(n)) _vipWho.set(n,[]); _vipWho.get(n).push(P.id); };
    if(P.type==='team'||P.type==='club'){ if(P.roster){ for(const p of P.roster.p) add(p[0]); if(P.roster.coach) add(P.roster.coach[0]); } } else add(vipName(P)); }
  return _vipWho; }
function vipTripsAround(P,t){ const out=[], j0=Math.floor((Math.floor(t/VIP_DAY)-P.off)/P.cyc); for(let j=j0-1;j<=j0+1;j++){ const T=vipTrip(P,j); if(T) out.push(T); } return out; }
// cette personne est-elle déjà en voyage avec un AUTRE groupe pendant ce voyage ? (le groupe le plus ancien garde la personne)
function vipBusy(name,T){ const ids=vipPersons().get(name)||[]; if(ids.length<2) return false; const a=T.go.P-3*3600000, b=T.back.arr+3*3600000;
  for(const id of ids){ if(id===T.P.id) continue; const Q=VIP_BY_ID[id]; for(const U of vipTripsAround(Q,T.go.P)){ if(U.back.arr+3*3600000<a||U.go.P-3*3600000>b) continue; if(U.go.P<T.go.P||(U.go.P===T.go.P&&id<T.P.id)) return true; } } return false; }
// --- qui voyage : la personnalité et son entourage (vrais noms ; anonymes quand on ne connaît pas l'effectif) ---
const VIP_NAMES={
  CD:{m:['Blaise','Fiston','Gloire','Junior','Papy','Trésor','Cédric','Héritier','Dieumerci','Josué','Elie','Patrick'],f:['Grâce','Divine','Esther','Sarah','Mireille','Nadine','Chantal','Bénie'],last:['Kabongo','Nsimba','Ilunga','Lokole','Mabiala','Kalala','Mbuyi','Tshibangu','Kasongo','Mukendi','Ngoy','Lukusa']},
  FR:{m:['Antoine','Lucas','Hugo','Théo','Nathan','Clément','Baptiste','Raphaël','Maxime','Julien'],f:['Camille','Chloé','Léa','Manon','Inès','Juliette','Louise','Claire'],last:['Dubois','Lefèvre','Moreau','Girard','Bernard','Roux','Fontaine','Lambert','Mercier','Garnier']},
  AF:{m:['Ibrahim','Moussa','Kwame','Yao','Emeka','Sipho','Omar','Youssef','Koffi','Abdou'],f:['Aminata','Awa','Fatou','Ngozi','Amina','Naledi','Salma','Ama'],last:['Diallo','Traoré','Mensah','Okafor','Ndiaye','Koné','Haddad','Nkosi','Boateng','Bamba']},
  EU:{m:['Daniel','Thomas','Marco','Pablo','Luca','Jonas','David','Miguel'],f:['Emma','Sofia','Laura','Anna','Marta','Elena'],last:['Martin','García','Rossi','Müller','Silva','Smith','Fernández','Peeters']},
  AM:{m:['Marcus','Tyler','Jordan','Brandon','Diego','Carlos'],f:['Amanda','Keisha','Megan','Camila','Valentina'],last:['Brooks','Coleman','Harper','Reed','González','Pereira']},
  ME:{m:['Faisal','Omar','Khalid','Saeed','Ahmed'],f:['Rania','Layla','Noor','Amal'],last:['Al-Masri','Al-Sayed','Al-Farsi','Haddad','Nasser']}
};
function vipNamePool(cc){ if(VIP_NAMES[cc]) return VIP_NAMES[cc]; const r=(typeof COUNTRIES!=='undefined'&&COUNTRIES[cc]&&COUNTRIES[cc][1])||'EU'; return r==='AF'?VIP_NAMES.AF:r==='ME'?VIP_NAMES.ME:r==='AM'||r==='NA'||r==='SA'?VIP_NAMES.AM:VIP_NAMES.EU; }
function vipPeople(T,kind){ const P=T.P, yr=new Date((kind==='go'?T.go:T.back).P).getUTCFullYear(), r=vipRnd(P.id+'|'+T.j+'|'+kind), pool=vipNamePool(P.nat), used=new Set(), out=[];
  const pk=a=>a[Math.floor(r()*a.length)], age=by=>by?yr-by:0;
  const anon=(fem,job,role,a)=>{ let f,l,g=0; do{ f=pk(fem?pool.f:pool.m); l=pk(pool.last); g++; }while(used.has(f+l)&&g<12); used.add(f+l); return {first:f,last:l,fem,job,role,age:a}; };
  if(P.type==='team'||P.type==='club'){ const why=T.why, grp=P.first+' '+P.last;
    const co=P.roster&&P.roster.coach; if(co&&!vipBusy(co[0],T)){ const [f,...l]=co[0].split(' '); out.push({first:f,last:l.join(' '),fem:false,job:(P.type==='team'?'sélectionneur':'entraîneur')+' · '+grp,role:'coach',age:age(co[1]),lead:1,real:1,why}); }
    const pl=(P.roster&&P.roster.p)||[]; for(const p of pl){ if(vipBusy(p[0],T)) continue; const sp=p[0].split(' '), f=sp.length>1?sp[0]:p[0], l=sp.length>1?sp.slice(1).join(' '):''; out.push({first:f,last:l,fem:P.fem,job:(P.type==='team'?(P.fem?'internationale':'international')+' · ':'joueur · ')+p[2],role:'joueur',age:age(p[1]),lead:out.length?0:1,real:1,why}); }
    // effectif complété par des joueurs / joueuses dont le nom n'est pas publié ici (jamais un faux nom présenté comme vrai)
    const nn=P.type==='team'?20:18; let k=1; while(out.length<nn){ const fem=P.fem; out.push({first:fem?'Joueuse':'Joueur',last:'n°'+(k+out.length)+' · '+grp,fem,job:(fem?'joueuse':'joueur')+' de la délégation · '+grp,role:'joueur',age:fem?20+Math.floor(r()*12):19+Math.floor(r()*14),anon:1,why,lead:out.length?0:1}); k=0; }
    out.push(anon(false,'médecin de l’équipe · '+grp,'staff',38+Math.floor(r()*18)),anon(false,'kinésithérapeute · '+grp,'staff',30+Math.floor(r()*18)),anon(!P.fem?r()<0.5:true,'attaché(e) de presse · '+grp,'staff',28+Math.floor(r()*15)),anon(false,'intendant · '+grp,'staff',35+Math.floor(r()*20)));
    for(const o of out) o.why=o.why||why; return out; }
  out.push({first:P.first,last:P.last,fem:P.fem,job:P.role,role:'principal',age:age(P.by),lead:1,real:1,why:T.why});
  const JOBS=P.type==='org'?['chef de cabinet','conseiller','responsable de la sécurité','attaché(e) de presse','interprète']:P.type==='inv'?['directeur financier','assistante de direction','avocat d’affaires','analyste']:['manager','garde du corps','assistante personnelle','attaché(e) de presse','photographe'];
  for(let i=0;i<P.g;i++) out.push(anon(r()<0.4,JOBS[i%JOBS.length]+' de '+vipName(P),'entourage',28+Math.floor(r()*26)));
  return out; }
function vipRnd(s){ let a=vipH(s)||1; return ()=>{ a^=a<<13; a>>>=0; a^=a>>>17; a^=a<<5; a>>>=0; return (a%1e6)/1e6; }; }
// --- par vol : qui est à bord de CE vol (ac.id = 'R'+clé du vol) ------------------------
const _vipDayMap=new Map();
function vipDayMap(day){ if(_vipDayMap.has(day)) return _vipDayMap.get(day); const m=new Map();
  for(const P of VIP_LIST){ for(const T of vipTripsAround(P,day*VIP_DAY+VIP_DAY/2)){ for(const {f,kind} of T.legs){ if(Math.floor(f.P/VIP_DAY)!==day) continue; const id='R'+f.key; if(!m.has(id)) m.set(id,{T,kind,f}); } } }
  _vipDayMap.set(day,m); if(_vipDayMap.size>40) _vipDayMap.delete(_vipDayMap.keys().next().value); return m; }
function vipOnFlight(acId,dep){ if(!acId||dep==null) return null; vipSync(); const d=Math.floor(dep/VIP_DAY); for(const k of [d,d-1,d+1]){ const x=vipDayMap(k).get(acId); if(x) return x; } return null; }
// remplace des lignes du manifeste par la personnalité et sa délégation (appelé par manifestFor : carte, 3D, aérogare voient les mêmes)
function vipInject(out,ac,leg){ try{ if(!ac||!(ac._riv||/^R/.test(String(ac.id)))||!out||!out.rows||out.rows.length<12) return; const X=vipOnFlight(ac.id,leg.dep); if(!X) return; const T=X.T, f=X.f; if(leg.from!==f.from||leg.to!==f.to) return;
    const ppl=vipPeople(T,X.kind), rows=out.rows, P=T.P, n=Math.min(ppl.length,rows.length-6); let idx=0;
    for(let k=0;k<n;k++){ while(idx<rows.length&&rows[idx].star) idx++; if(idx>=rows.length) break; const who=ppl[k], base=rows[idx], cls=who.lead||who.role==='coach'||P.type==='org'||P.type==='inv'||P.type==='star'?(base.cls==='f'?'f':'j'):(base.cls==='y'||base.cls==='w'?'j':base.cls);
      Object.assign(base,{pers:P.id,ptype:P.type,vip:1,pb:(P.type==='team'||P.type==='club'||who.lead)?1:0,star:0,prole:who.job,pwhy:who.why||'',preal:who.real?1:0,panon:who.anon?1:0,
        first:who.first,last:who.last,name:(who.first+' '+who.last).trim(),F:!!who.fem,age:who.age||base.age,nat:P.nat,passportCC:P.nat,home:(typeof AP==='function'&&AP(P.home)?AP(P.home).city:base.home),
        wealth:'rich',purp:'business',job:who.job,avatar:who.lead?P.av:'🧍',cls,story:who.lead?P.note:'Membre de la délégation de '+vipName(P)+'.',mood:'ravi(e)',moodWhy:'',assist:'',bags:who.role==='joueur'?1:1,
        visa:P.nat===(AP(leg.to)||{}).cc?'Pas de visa requis':'Visa diplomatique / affaires valide',tier:'Platinum',kit:P.type==='team'||P.type==='club'?P.id:''}); idx++; }
    out.vip={id:P.id,kind:X.kind,why:T.why,n}; }catch(e){ console.warn('vip',e); } }
// prochains passages d'une personnalité dans un aéroport (pour le panneau de l'aérogare)
function vipUpcoming(code,now,days){ vipSync(); const out=[], d0=Math.floor(now/VIP_DAY); for(let d=d0;d<=d0+(days||6);d++){ for(const [id,X] of vipDayMap(d)){ const f=X.f; if(f.from===code&&f.P>now) out.push({P:X.T.P,kind:'out',t:f.P,f,T:X.T}); if(f.to===code&&f.arr>now) out.push({P:X.T.P,kind:'in',t:f.arr,f,T:X.T}); } }
  out.sort((a,b)=>a.t-b.t); return out; }
// --- chefs d'État : visites officielles à Kinshasa dans leur avion présidentiel -----------------
// fenêtre de mouvement présidentiel s (début de fermeture) → qui ? Tshisekedi la plupart du temps, sinon un chef d'État en visite officielle
function vipStateWho(s){ const h=vipH('state|'+s); if(h%100<62) return {cc:VIP_TSH[0],title:VIP_TSH[1],name:VIP_TSH[2],by:VIP_TSH[3],col:VIP_TSH[4],home:1};
  const ok=VIP_STATE.filter(a=>(!a[5]||s<=vipYmd(a[5]))&&!(typeof vipStateBusy==='function'&&vipStateBusy(a[0],s))); if(!ok.length) return {cc:VIP_TSH[0],title:VIP_TSH[1],name:VIP_TSH[2],by:VIP_TSH[3],col:VIP_TSH[4],home:1};   /* jamais un chef d'État déjà en visite ailleurs */ const a=ok[(h>>>8)%ok.length]; return {cc:a[0],title:a[1],name:a[2],by:a[3],col:a[4],home:0}; }
// --- chefs d'État en visite officielle DANS LE MONDE (aérogare) ---------------------------------
// Chaque chef d'État (sauf le président Tshisekedi, que l'on voit à N'Djili) fait une visite officielle tous les
// 10 à 15 jours : décollage de sa capitale dans son avion présidentiel, arrivée dans un autre pays (tapis rouge,
// cortège), 1 à 2 jours sur place, retour. Jamais deux visites à la fois pour la même personne.
// Visites simulées par le jeu (pas l'agenda officiel réel).
const VIP_CAP={AO:'LAD',CG:'BZV',ZA:'JNB',KE:'NBO',TZ:'DAR',BI:'BJM',ZM:'LUN',NG:'ABV',SN:'DSS',CI:'ABJ',CM:'NSI',GA:'LBV',CF:'BGF',TD:'NDJ',GH:'ACC',EG:'CAI',MA:'RBA',ET:'ADD',TG:'LFW',MZ:'MPM',NA:'WDH',BW:'GBE',ZW:'HRE',FR:'CDG',BE:'BRU',QA:'DOH',AE:'AUH',TR:'ESB',US:'IAD'};
const VIP_SDEST=['JNB','CDG','LHR','JFK','IAD','ADD','NBO','CAI','CMN','RBA','DSS','ABJ','LOS','ABV','ACC','LAD','DXB','AUH','DOH','IST','BRU','FCO','MAD','FRA','BER','GVA','PEK','GRU','DAR','KGL','EBB','LBV','BZV','NSI','DLA','HRE','LUN','MPM','WDH','GBE','RUH','JED','LFW','BKO','NDJ','DEL','TYO','NRT'];
const _vipSV=new Map();
function vipStateHeads(){ return VIP_STATE.filter(a=>VIP_CAP[a[0]]&&typeof AP==='function'&&AP(VIP_CAP[a[0]])); }
function vipStateVisit(a,j){ const k=a[0]+'|'+j; if(_vipSV.has(k)) return _vipSV.get(k); const h=vipH('sv|'+k), cyc=10+vipH('svc|'+a[0])%6, off=vipH('svo|'+a[0])%cyc, day=off+j*cyc, home=VIP_CAP[a[0]], H=AP(home);
  let V=null; const until=a[5]?vipYmd(a[5]):0;
  if(H&&!(until&&day*VIP_DAY>until)){ const ds=VIP_SDEST.filter(c=>c!==home&&c!=='FIH'&&AP(c)&&AP(c).cc!==a[0]); const to=ds[h%ds.length], B=AP(to);
    if(B){ const km=typeof gcDist==='function'?gcDist(H,B):3000, fly=Math.round((km/820+0.6)*60)*60000, tzB=(typeof tzAt==='function'?tzAt(to,day*VIP_DAY):0)*3600000, tzA=(typeof tzAt==='function'?tzAt(home,day*VIP_DAY):0)*3600000;
      let arr=day*VIP_DAY-tzB+(10+(h>>>4)%7)*3600000+((h>>>8)%4)*900000, dep=arr-fly, stay=1+(h>>>12)%2, back=(day+stay)*VIP_DAY-tzB+(9+(h>>>14)%6)*3600000+((h>>>18)%4)*900000; if(back<arr+16*3600000) back+=VIP_DAY; const home2=back+fly;   /* au moins une nuit sur place */
      V={cc:a[0],title:a[1],name:a[2],by:a[3],col:a[4],home,to,dep,arr,back,ret:home2,j,fn:a[0]+' 001'}; } }
  _vipSV.set(k,V); if(_vipSV.size>3000) _vipSV.delete(_vipSV.keys().next().value); return V; }
function vipStateVisitsAround(a,t){ const cyc=10+vipH('svc|'+a[0])%6, off=vipH('svo|'+a[0])%cyc, j0=Math.floor((Math.floor(t/VIP_DAY)-off)/cyc), out=[]; for(let j=j0-1;j<=j0+1;j++){ const V=vipStateVisit(a,j); if(V) out.push(V); } return out; }
// en voyage à l'instant t ? (de son décollage au retour, avec une marge)
function vipStateBusy(cc,t){ const a=VIP_STATE.find(x=>x[0]===cc); if(!a||!VIP_CAP[cc]) return false; return vipStateVisitsAround(a,t).some(V=>t>=V.dep-4*3600000&&t<=V.ret+4*3600000); }
// les mouvements présidentiels dans un aéroport entre t0 et t1 : arrivées (in) et départs (out)
function vipStateAt(code,t0,t1){ const out=[]; for(const a of vipStateHeads()) for(const V of vipStateVisitsAround(a,(t0+t1)/2)){
    const ev=[[V.home,'out',V.dep],[V.to,'in',V.arr],[V.to,'out',V.back],[V.home,'in',V.ret]]; for(const [c,kind,t] of ev) if(c===code&&t>=t0&&t<=t1) out.push({V,kind,t}); }
  return out.sort((x,y)=>x.t-y.t); }
