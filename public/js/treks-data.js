/* Official Aranya Vihaara (Karnataka Forest Department) trek list: 37 treks, grouped by district.
   Source for names/districts: Indiahikes "Karnataka treks permit process" (lists the portal's treks).
   Difficulty, distance, fees and quotas change and are NOT repeated here — check the official portal.

   Optional photos: put a file in public/images/treks/ and set  img: "my-trek.jpg"  on the entry below.
   Entries without a photo get a generated mountain illustration.
   (photo: "x.jpg" uses a file from public/images/ — already in the site gallery.) */
window.KT_TREKS = {
  portal: "https://aranyavihaara.karnataka.gov.in",
  treks: [
    { n: "Makalidurga", d: "Bengaluru Rural", t: ["fort", "peak"], s: "A hill-fort trek within easy reach of Bengaluru." },
    { n: "Nagamalai Trek", d: "Chamarajanagara", t: ["peak"], s: "A forest-department hill trek in Chamarajanagara district." },
    { n: "Kaiwara Betta", d: "Chikkaballapur", t: ["peak"], s: "A hill walk near Kaiwara, popular as a short getaway from Bengaluru." },
    { n: "Skandagiri", d: "Chikkaballapur", t: ["fort", "peak"], s: "Famous for pre-dawn climbs to watch the sun rise above a sea of clouds." },
    { n: "Ballarayanduragakote", d: "Chikmagalur", t: ["fort", "forest"], s: "A historic hill fort set in the Western Ghats." },
    { n: "Bandaje Waterfall", d: "Chikmagalur", t: ["waterfall", "forest"], photo: "chikmagalur.jpg", s: "A forest trail leading to a Western Ghats waterfall." },
    { n: "Ettina Bhuja", d: "Chikmagalur", t: ["peak"], s: "“Bull’s shoulder” — a Western Ghats ridge named for its shape." },
    { n: "Gangadikall", d: "Chikmagalur", t: ["peak", "forest"], s: "A peak in the Kudremukh range of the Western Ghats." },
    { n: "Kotegudda", d: "Chikmagalur", t: ["peak"], s: "A hill trek in the Chikmagalur Western Ghats." },
    { n: "Kudremukh", d: "Chikmagalur", t: ["peak", "forest"], s: "The “horse-face” peak: rolling grasslands and shola forest in Kudremukh National Park." },
    { n: "Kurinjal", d: "Chikmagalur", t: ["peak"], s: "A hill trek in the Chikmagalur Western Ghats." },
    { n: "Merthigudda", d: "Chikmagalur", t: ["peak"], s: "A hill trek in the Chikmagalur Western Ghats." },
    { n: "Narasimhaparvatha", d: "Chikmagalur", t: ["peak", "forest"], s: "A monsoon-forest peak in the Agumbe–Kudremukh Western Ghats." },
    { n: "Valikunja", d: "Chikmagalur", t: ["forest"], s: "A forest-department trail in the Chikmagalur Western Ghats." },
    { n: "Bandage Trek via Volambra", d: "Dakshina Kannada", t: ["forest"], s: "A Western Ghats trail starting from Volambra." },
    { n: "Nethravathi", d: "Dakshina Kannada", t: ["peak", "forest"], s: "A Western Ghats trek in the catchment of the Nethravathi river." },
    { n: "Chandrampalli Nature Trail – Long", d: "Kalaburagi", t: ["trail"], s: "The longer nature trail near Chandrampalli in northern Karnataka." },
    { n: "Chandrampalli Nature Trail – Short", d: "Kalaburagi", t: ["trail"], s: "The shorter nature trail near Chandrampalli in northern Karnataka." },
    { n: "Abailu – Udumbepare", d: "Kodagu", t: ["forest"], s: "A forest-department route in Kodagu." },
    { n: "Beedahalli – KP – Beedahalli", d: "Kodagu", t: ["peak", "forest"], s: "Round trip to Kumara Parvatha (KP) from the Beedahalli side." },
    { n: "Beedahalli – KP – Subrahmanya", d: "Kodagu", t: ["peak", "forest"], s: "Cross-over trek over Kumara Parvatha (KP), ending at Subrahmanya." },
    { n: "Irpu – Narimale Camp – Brahmagiri", d: "Kodagu", t: ["peak", "forest"], s: "A Brahmagiri-range route via Narimale camp, in the Brahmagiri wildlife area." },
    { n: "Kutiyala – Nandigunda – Sharadhabhi", d: "Kodagu", t: ["forest"], s: "A forest-department route in Kodagu." },
    { n: "Subrahmanya – KP – Subrahmanya", d: "Kodagu", t: ["peak", "forest"], s: "Round trip to Kumara Parvatha (KP) from Subrahmanya." },
    { n: "Tadiayandmole", d: "Kodagu", t: ["peak"], photo: "coorg.webp", s: "Tadiandamol — widely known as the highest peak in Kodagu." },
    { n: "Talacauvery – Nishaanimotte", d: "Kodagu", t: ["peak", "forest"], s: "A route from Talacauvery, the source of the Kaveri, to Nishaanimotte." },
    { n: "Antaragange", d: "Kolar", t: ["peak", "trail"], s: "Rocky hill with caves and a perennial spring (the “underground Ganga”)." },
    { n: "Bidirukatte", d: "Ramanagara", t: ["trail"], s: "A forest-department trek in Ramanagara district." },
    { n: "Savandurga", d: "Ramanagara", t: ["fort", "peak"], s: "A fort-crowned monolith, said to be among the largest in Asia." },
    { n: "Kodachadri via Hidlumane", d: "Shivamogga", t: ["peak", "waterfall", "forest"], s: "To Kodachadri by way of Hidlumane Falls, through Western Ghats forest." },
    { n: "Kodachadri via Valur", d: "Shivamogga", t: ["peak", "forest"], s: "The Valur-side route up Kodachadri." },
    { n: "Narasimhaparvatha via Malanduru", d: "Shivamogga", t: ["peak", "forest"], s: "Narasimha Parvatha approached from Malanduru." },
    { n: "Chinaga Betta", d: "Tumakuru", t: ["peak"], s: "A hill trek in Tumakuru district." },
    { n: "Devrayanadurga", d: "Tumakuru", t: ["fort", "peak"], s: "A hill-fort and temple hill, with forest trails." },
    { n: "Ramadevara Betta", d: "Tumakuru", t: ["peak"], s: "A hill trek in Tumakuru district." },
    { n: "Siddarabetta", d: "Tumakuru", t: ["peak"], s: "A rocky hill trek in Tumakuru district." },
    { n: "Valikunja – Kervashe, Karkala", d: "Udupi", t: ["forest"], s: "A Western Ghats forest trail near Karkala." }
  ]
};
