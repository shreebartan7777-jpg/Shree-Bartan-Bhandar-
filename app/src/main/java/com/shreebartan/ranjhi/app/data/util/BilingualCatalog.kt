package com.shreebartan.ranjhi.app.data.util

import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.Product
import java.util.Locale

object BilingualCatalog {

    private data class BilingualEntry(
        val hi: String,
        val en: String,
        val hiAliases: List<String> = emptyList(),
        val enAliases: List<String> = emptyList()
    )

    /**
     * Comprehensive bidirectional utensil, material, brand, and shop vocabulary.
     * Exact matches are resolved first; multi-word phrases and individual words are
     * matched greedily longest-first so compound product names and transaction items
     * translate smoothly while unknown model codes/terms remain cleanly preserved.
     */
    private val entries: List<BilingualEntry> = listOf(
        // --- Main Categories / Metals / Materials ---
        BilingualEntry("अन्य", "Other"),
        BilingualEntry("अन्य बर्तन", "Other Utensils"),
        BilingualEntry("स्टेनलेस स्टील", "Stainless Steel", hiAliases = listOf("स्टील", "स्टेनलेस"), enAliases = listOf("steel", "stainless")),
        BilingualEntry("पीतल", "Brass", hiAliases = listOf("पीतल का", "पीतल की", "पीतल के")),
        BilingualEntry("तांबा", "Copper", hiAliases = listOf("ताँबा", "तांबे", "ताँबे")),
        BilingualEntry("कांसा", "Bronze", hiAliases = listOf("काँसा", "कांसे", "काँसे"), enAliases = listOf("kansa", "bronze / kansa")),
        BilingualEntry("एल्युमिनियम", "Aluminium", hiAliases = listOf("एल्युमीनियम", "अल्युमिनियम", "एल्मुनियम", "एलुमिनियम"), enAliases = listOf("aluminum", "hindalium", "हिंडालियम")),
        BilingualEntry("लोहा", "Iron", hiAliases = listOf("लोहे")),
        BilingualEntry("कास्ट आयरन", "Cast Iron"),
        BilingualEntry("नॉन-स्टिक", "Non-Stick", hiAliases = listOf("नॉन स्टिक", "नोन स्टिक", "नोन-स्टिक"), enAliases = listOf("non stick", "nonstick")),
        BilingualEntry("हार्ड एनोडाइज्ड", "Hard Anodized", enAliases = listOf("anodized", "hard anodised")),
        BilingualEntry("ट्राइप्लाई", "Tri-Ply", hiAliases = listOf("ट्राईप्लाई", "ट्राई प्लाई"), enAliases = listOf("triply", "tri ply")),
        BilingualEntry("कांच", "Glassware", hiAliases = listOf("काँच")),
        BilingualEntry("बोरोसिलिकेट", "Borosilicate"),
        BilingualEntry("मेलामाइन", "Melamine", hiAliases = listOf("मेलामाईन")),
        BilingualEntry("प्लास्टिक", "Plastic"),
        BilingualEntry("फाइबर", "Fiber", enAliases = listOf("fibre")),
        BilingualEntry("सिरेमिक", "Ceramic"),
        BilingualEntry("सिलिकॉन", "Silicone"),
        BilingualEntry("लकड़ी", "Wood", hiAliases = listOf("वुडन"), enAliases = listOf("wooden")),
        BilingualEntry("मिट्टी", "Clay", enAliases = listOf("terracotta", "टेराकोटा")),
        BilingualEntry("इलेक्ट्रॉनिक्स", "Electronics", hiAliases = listOf("इलेक्ट्रॉनिक", "इलेक्ट्रिक"), enAliases = listOf("electronic", "electric")),
        BilingualEntry("किचन अप्लायंसेस", "Kitchen Appliances", enAliases = listOf("appliances", "home appliances")),
        BilingualEntry("किचनवेयर", "Kitchenware"),
        BilingualEntry("कुकवेयर", "Cookware"),
        BilingualEntry("टेबलवेयर", "Tableware"),
        BilingualEntry("क्रॉकरी", "Crockery"),
        BilingualEntry("होटलवेयर", "Hotelware"),
        BilingualEntry("कटलरी", "Cutlery"),
        BilingualEntry("पूजा सामग्री", "Pooja Essentials", hiAliases = listOf("पूजा", "पूजा बर्तन", "पूजा सामान"), enAliases = listOf("pooja", "pooja items", "puja", "puja essentials")),
        BilingualEntry("गिफ्ट सेट", "Gift Set", enAliases = listOf("gift pack")),
        BilingualEntry("घरेलू सामान", "Household Items", enAliases = listOf("household")),

        // --- Pressure Cookers, Pots & Cookware ---
        BilingualEntry("प्रेशर कुकर", "Pressure Cooker", hiAliases = listOf("प्रेशर कूकर")),
        BilingualEntry("कुकर", "Cooker", hiAliases = listOf("कूकर")),
        BilingualEntry("कड़ाही", "Kadhai", hiAliases = listOf("कढ़ाई", "कराही", "कढाई"), enAliases = listOf("kadai", "karahi")),
        BilingualEntry("डीप कड़ाही", "Deep Kadhai", enAliases = listOf("deep kadai")),
        BilingualEntry("फ्लैट कड़ाही", "Flat Kadhai", enAliases = listOf("flat kadai")),
        BilingualEntry("तवा", "Tawa", enAliases = listOf("tava")),
        BilingualEntry("रोटी तवा", "Roti Tawa"),
        BilingualEntry("डोसा तवा", "Dosa Tawa"),
        BilingualEntry("अप्पे पैन", "Appe Pan", hiAliases = listOf("अप्पम मेकर"), enAliases = listOf("appam maker", "paniyaram pan")),
        BilingualEntry("फ्राइंग पैन", "Fry Pan", hiAliases = listOf("फ्राई पैन", "फ्राइपैन"), enAliases = listOf("frying pan", "frypan")),
        BilingualEntry("सॉस पैन", "Sauce Pan", hiAliases = listOf("सास पैन", "चाय पैन"), enAliases = listOf("saucepan", "tea pan")),
        BilingualEntry("तड़का पैन", "Tadka Pan"),
        BilingualEntry("ग्रिल पैन", "Grill Pan"),
        BilingualEntry("पैन", "Pan"),
        BilingualEntry("भगोना", "Patila", hiAliases = listOf("भगौना", "भंगोना", "गंज", "गंजी", "गंजीया", "पतीला", "पतेला", "पतेली", "टोप", "टॉप", "टोपिया", "तपेली", "देगची", "डेगची"), enAliases = listOf("bhagona", "bhaguna", "ganj", "ganji", "tope", "tapeli", "degchi")),
        BilingualEntry("परात", "Parat", enAliases = listOf("praat")),
        BilingualEntry("हांडी", "Handi"),
        BilingualEntry("लगन", "Lagan"),
        BilingualEntry("कूकवेयर सेट", "Cookware Set"),
        BilingualEntry("इडली मेकर", "Idli Maker", hiAliases = listOf("इडली कुकर", "इडली स्टैंड"), enAliases = listOf("idli cooker", "idli stand")),
        BilingualEntry("मोमो स्टीमर", "Momo Steamer"),
        BilingualEntry("ढोकला मेकर", "Dhokla Maker", hiAliases = listOf("ढोकला स्टैंड"), enAliases = listOf("dhokla stand")),
        BilingualEntry("स्टीमर", "Steamer"),
        BilingualEntry("गैस तंदूर", "Gas Tandoor", hiAliases = listOf("तंदूर", "बाटी कुकर"), enAliases = listOf("tandoor", "bati cooker")),
        BilingualEntry("अंगीठी", "Angithi"),

        // --- Thali, Plates, Bowls, Glasses & Serving ---
        BilingualEntry("थाली सेट", "Thali Set"),
        BilingualEntry("भोजन थाली", "Dinner Thali"),
        BilingualEntry("थाली", "Thali"),
        BilingualEntry("डिनर सेट", "Dinner Set"),
        BilingualEntry("पुडिंग सेट", "Pudding Set"),
        BilingualEntry("लेमन सेट", "Lemon Set"),
        BilingualEntry("आइसक्रीम सेट", "Ice Cream Set"),
        BilingualEntry("गिलास", "Glass", enAliases = listOf("tumbler")),
        BilingualEntry("लस्सी गिलास", "Lassi Glass"),
        BilingualEntry("चाय गिलास", "Tea Glass"),
        BilingualEntry("कटोरी", "Bowl", enAliases = listOf("katori")),
        BilingualEntry("कटोरा", "Big Bowl", enAliases = listOf("katora")),
        BilingualEntry("सूप बाउल", "Soup Bowl"),
        BilingualEntry("सर्विंग बाउल", "Serving Bowl"),
        BilingualEntry("मिक्सिंग बाउल", "Mixing Bowl"),
        BilingualEntry("डोंगा", "Serving Bowl", enAliases = listOf("donga")),
        BilingualEntry("फुल प्लेट", "Full Plate"),
        BilingualEntry("हाफ प्लेट", "Half Plate"),
        BilingualEntry("क्वार्टर प्लेट", "Quarter Plate"),
        BilingualEntry("नाश्ता प्लेट", "Snacks Plate", hiAliases = listOf("स्नैक्स प्लेट")),
        BilingualEntry("प्लेट", "Plate", enAliases = listOf("dish")),
        BilingualEntry("सर्विंग ट्रे", "Serving Tray"),
        BilingualEntry("ट्रे", "Tray"),
        BilingualEntry("कप प्लेट", "Cup & Saucer", enAliases = listOf("cup saucer", "cup and saucer")),
        BilingualEntry("कप", "Cup"),
        BilingualEntry("कॉफी मग", "Coffee Mug"),
        BilingualEntry("मग", "Mug"),

        // --- Storage, Containers, Bottles & Tiffins ---
        BilingualEntry("टिफिन बॉक्स", "Tiffin Box", hiAliases = listOf("टिफिन")),
        BilingualEntry("लंच बॉक्स", "Lunch Box"),
        BilingualEntry("हॉट केस", "Hot Case", hiAliases = listOf("हॉटपॉट", "रोटी बॉक्स", "रोटी डिब्बा", "कैसरोल", "थर्मोवेयर"), enAliases = listOf("casserole", "roti box", "hotpot", "hot pot")),
        BilingualEntry("थर्मस फ्लास्क", "Thermos Flask", hiAliases = listOf("थर्मस"), enAliases = listOf("thermos", "flask", "vacuum flask")),
        BilingualEntry("वाटर बोतल", "Water Bottle"),
        BilingualEntry("बोतल", "Bottle"),
        BilingualEntry("वाटर जग", "Water Jug"),
        BilingualEntry("जग", "Jug"),
        BilingualEntry("वाटर कैंपर", "Water Camper", hiAliases = listOf("कैंपर"), enAliases = listOf("camper")),
        BilingualEntry("मसाला दानी", "Masala Box", hiAliases = listOf("मसाला डिब्बा", "मसालदानी"), enAliases = listOf("spice box", "masala dabba")),
        BilingualEntry("कंटेनर सेट", "Container Set"),
        BilingualEntry("कंटेनर", "Container"),
        BilingualEntry("डिब्बा", "Storage Box", hiAliases = listOf("डब्बा", "बरनी", "कनस्तर"), enAliases = listOf("dabba", "box", "barni")),
        BilingualEntry("आटा टंकी", "Atta Tanki", hiAliases = listOf("आटे की टंकी")),
        BilingualEntry("चावल टंकी", "Rice Tanki", hiAliases = listOf("चावल की टंकी")),
        BilingualEntry("टंकी", "Storage Tank", enAliases = listOf("tanki")),
        BilingualEntry("ड्रम", "Drum"),
        BilingualEntry("कोठी", "Kothi"),
        BilingualEntry("घी दानी", "Ghee Pot", hiAliases = listOf("घी पॉट")),
        BilingualEntry("तेल केन", "Oil Can", hiAliases = listOf("ऑयल डिस्पेंसर"), enAliases = listOf("oil dispenser", "oil pot")),
        BilingualEntry("नमक दानी", "Salt Shaker"),
        BilingualEntry("अचार जार", "Pickle Jar"),
        BilingualEntry("जार", "Jar"),
        BilingualEntry("केन", "Can"),
        BilingualEntry("घड़ा", "Pitcher", hiAliases = listOf("मटका"), enAliases = listOf("matka", "ghada")),
        BilingualEntry("लोटा", "Lota"),
        BilingualEntry("बाल्टी", "Bucket", hiAliases = listOf("डोल"), enAliases = listOf("balti")),
        BilingualEntry("मग्गा", "Bath Mug"),
        BilingualEntry("टब", "Tub"),
        BilingualEntry("तसला", "Tasla", hiAliases = listOf("घमेला", "तगारी"), enAliases = listOf("ghamela", "tagari")),

        // --- Kitchen Tools, Spoons & Accessories ---
        BilingualEntry("चम्मच", "Spoon"),
        BilingualEntry("चमचा", "Serving Spoon"),
        BilingualEntry("बड़ा चम्मच", "Tablespoon"),
        BilingualEntry("छोटा चम्मच", "Teaspoon"),
        BilingualEntry("काँटा", "Fork", hiAliases = listOf("कांटा")),
        BilingualEntry("किचन नाइफ", "Kitchen Knife"),
        BilingualEntry("चाकू", "Knife"),
        BilingualEntry("छीलनी", "Peeler"),
        BilingualEntry("कद्दूकस", "Grater"),
        BilingualEntry("कैंची", "Scissors"),
        BilingualEntry("चिमटा", "Tongs", enAliases = listOf("tong")),
        BilingualEntry("सड़सी", "Pincer", hiAliases = listOf("संडसी", "संडासी", "पकड़", "पक्कड़"), enAliases = listOf("pincers", "holder", "sansi", "pakad")),
        BilingualEntry("कलछी", "Ladle", hiAliases = listOf("करछी", "कछी", "कल्छी", "करछुल", "डब्बू", "पली"), enAliases = listOf("karchhi", "kachhi", "dabbu")),
        BilingualEntry("पौना", "Skimmer", hiAliases = listOf("पौनी", "झारा", "झरनी", "छनोटा"), enAliases = listOf("jhara", "pauna")),
        BilingualEntry("पलटा", "Spatula", enAliases = listOf("turner")),
        BilingualEntry("मथनी", "Churner", hiAliases = listOf("रई", "रही", "मधानी", "घोटनी", "दाल घोटनी"), enAliases = listOf("rai", "mathani")),
        BilingualEntry("फेंटनी", "Whisk", enAliases = listOf("beater")),
        BilingualEntry("चाय छन्नी", "Tea Strainer"),
        BilingualEntry("आटा छलनी", "Flour Sieve", hiAliases = listOf("आटा चालनी")),
        BilingualEntry("छन्नी", "Strainer", hiAliases = listOf("छलनी", "चालनी", "चलनी", "जाली"), enAliases = listOf("sieve", "mesh", "chalni", "channi")),
        BilingualEntry("चकला बेलन", "Chakla Belan"),
        BilingualEntry("बेलन", "Rolling Pin"),
        BilingualEntry("चकला", "Rolling Board", hiAliases = listOf("पाटा", "पीढ़ा", "पट्टा")),
        BilingualEntry("चॉपिंग बोर्ड", "Chopping Board"),
        BilingualEntry("ओखली मूसल", "Mortar & Pestle", hiAliases = listOf("खलबट्टा", "खल बट्टा", "इमामदस्ता", "अदरक कूटनी", "कूटनी"), enAliases = listOf("mortar and pestle", "khalbatta", "kutni")),
        BilingualEntry("नींबू निचोड़नी", "Lemon Squeezer", enAliases = listOf("lemon juicer")),
        BilingualEntry("आलू मैशर", "Potato Masher", hiAliases = listOf("मैशर"), enAliases = listOf("masher")),
        BilingualEntry("गैस लाइटर", "Gas Lighter", hiAliases = listOf("लाइटर"), enAliases = listOf("lighter")),
        BilingualEntry("बर्तन स्टैंड", "Utensil Stand", enAliases = listOf("dish rack", "kitchen rack")),
        BilingualEntry("चम्मच स्टैंड", "Spoon Stand"),
        BilingualEntry("कप स्टैंड", "Cup Stand"),
        BilingualEntry("गैस ट्रॉली", "Gas Trolley", hiAliases = listOf("सिलेंडर ट्रॉली"), enAliases = listOf("cylinder trolley")),
        BilingualEntry("रबर रिंग", "Gasket", hiAliases = listOf("गैस्केट", "कुकर रबर"), enAliases = listOf("rubber ring", "cooker gasket")),
        BilingualEntry("सीटी", "Whistle", hiAliases = listOf("कुकर सीटी")),
        BilingualEntry("टोकरी", "Basket"),
        BilingualEntry("सूप", "Winnowing Tray"),

        // --- Gas Stoves & Electrical / Appliances ---
        BilingualEntry("गैस चूल्हा", "Gas Stove", enAliases = listOf("stove", "gas burner")),
        BilingualEntry("मिक्सर ग्राइंडर", "Mixer Grinder", hiAliases = listOf("मिक्सी"), enAliases = listOf("mixie")),
        BilingualEntry("जूसर मिक्सर ग्राइंडर", "Juicer Mixer Grinder"),
        BilingualEntry("जूसर", "Juicer"),
        BilingualEntry("मिक्सर", "Mixer"),
        BilingualEntry("ग्राइंडर", "Grinder"),
        BilingualEntry("हैंड ब्लेंडर", "Hand Blender"),
        BilingualEntry("ब्लेंडर", "Blender"),
        BilingualEntry("चॉपर", "Chopper"),
        BilingualEntry("इंडक्शन कुकटॉप", "Induction Cooktop", hiAliases = listOf("इंडक्शन"), enAliases = listOf("induction")),
        BilingualEntry("इलेक्ट्रिक केतली", "Electric Kettle"),
        BilingualEntry("केतली", "Kettle"),
        BilingualEntry("राइस कुकर", "Rice Cooker"),
        BilingualEntry("सैंडविच मेकर", "Sandwich Maker"),
        BilingualEntry("टोस्टर", "Toaster"),
        BilingualEntry("आयरन प्रेस", "Electric Iron", hiAliases = listOf("प्रेस"), enAliases = listOf("steam iron", "dry iron")),
        BilingualEntry("इमर्शन रॉड", "Immersion Rod", enAliases = listOf("water heater rod")),
        BilingualEntry("वॉटर हीटर", "Water Heater"),
        BilingualEntry("गीज़र", "Geyser"),
        BilingualEntry("टेबल फैन", "Table Fan"),
        BilingualEntry("सीलिंग फैन", "Ceiling Fan"),
        BilingualEntry("पंखा", "Fan"),

        // --- Pooja Items ---
        BilingualEntry("पूजा थाली", "Pooja Thali", enAliases = listOf("puja thali")),
        BilingualEntry("आरती थाली", "Aarti Thali"),
        BilingualEntry("दीया", "Diya", hiAliases = listOf("दीपक")),
        BilingualEntry("अखंड ज्योति", "Akhand Jyoti"),
        BilingualEntry("अगरबत्ती स्टैंड", "Agarbatti Stand"),
        BilingualEntry("धूपदानी", "Dhoop Dani"),
        BilingualEntry("घंटी", "Bell"),
        BilingualEntry("शंख", "Conch"),
        BilingualEntry("कलश", "Kalash"),
        BilingualEntry("पंचपात्र", "Panchpatra"),
        BilingualEntry("आचमनी", "Achmani"),
        BilingualEntry("सिंहासन", "Singhasan"),
        BilingualEntry("मूर्ति", "Idol"),

        // --- Famous Utensil & Kitchen Appliance Brands (Pronunciation in HI, Exact Name in EN) ---
        BilingualEntry("प्रेस्टीज", "Prestige", hiAliases = listOf("प्रिस्टीज")),
        BilingualEntry("हॉकिंस", "Hawkins", hiAliases = listOf("हॉकिन्स", "हाकिंस")),
        BilingualEntry("फ्यूचुरा", "Futura"),
        BilingualEntry("मिल्टन", "Milton"),
        BilingualEntry("सेलो", "Cello"),
        BilingualEntry("पिजन", "Pigeon"),
        BilingualEntry("बटरफ्लाई", "Butterfly"),
        BilingualEntry("बजाज", "Bajaj"),
        BilingualEntry("फिलिप्स", "Philips"),
        BilingualEntry("उषा", "Usha"),
        BilingualEntry("प्रीति", "Preethi"),
        BilingualEntry("सुजाता", "Sujata"),
        BilingualEntry("वंडरशेफ", "Wonderchef"),
        BilingualEntry("विनोद", "Vinod"),
        BilingualEntry("नीलम", "Neelam"),
        BilingualEntry("अंजलि", "Anjali"),
        BilingualEntry("निर्लेप", "Nirlep"),
        BilingualEntry("बोरोसिल", "Borosil"),
        BilingualEntry("ला ओपाला", "La Opala"),
        BilingualEntry("सिग्नोरावेयर", "Signoraware"),
        BilingualEntry("जेपी", "Jaypee"),
        BilingualEntry("नयसा", "Nayasa"),
        BilingualEntry("सनफ्लेम", "Sunflame"),
        BilingualEntry("सूर्य", "Surya"),
        BilingualEntry("हैवेल्स", "Havells"),
        BilingualEntry("क्रॉम्पटन", "Crompton"),
        BilingualEntry("ओरिएंट", "Orient"),
        BilingualEntry("महाराजा", "Maharaja"),
        BilingualEntry("मेयर", "Meyer"),
        BilingualEntry("बर्गनर", "Bergner"),
        BilingualEntry("स्टीलॉक्स", "Steelox"),
        BilingualEntry("प्रदीप", "Pradeep"),
        BilingualEntry("हेज़ल", "Hazel"),
        BilingualEntry("ट्रियो", "Treo"),
        BilingualEntry("फैबर", "Faber"),
        BilingualEntry("ग्लेन", "Glen"),
        BilingualEntry("कैफ", "Kaff"),
        BilingualEntry("ल्यूमिनस", "Luminous"),
        BilingualEntry("वोल्टास", "Voltas"),
        BilingualEntry("केंट", "Kent"),
        BilingualEntry("लॉन्गवे", "Longway"),
        BilingualEntry("रांझी", "Ranjhi"),
        BilingualEntry("जबलपुर", "Jabalpur"),

        // --- Adjectives, Features, Units & Ledger Terms ---
        BilingualEntry("गैस व इंडक्शन दोनों", "Gas & Induction Both"),
        BilingualEntry("इंडक्शन बेस", "Induction Base"),
        BilingualEntry("इंडक्शन फ्रेंडली", "Induction Friendly"),
        BilingualEntry("गैस फ्रेंडली", "Gas Friendly"),
        BilingualEntry("हैवी गेज", "Heavy Gauge", hiAliases = listOf("हेवी गेज")),
        BilingualEntry("फूड ग्रेड", "Food Grade"),
        BilingualEntry("जंग रहित", "Rust Free", hiAliases = listOf("जंग रोधी"), enAliases = listOf("rust proof", "rust resistant")),
        BilingualEntry("ढक्कन सहित", "With Lid"),
        BilingualEntry("कांच के ढक्कन सहित", "With Glass Lid", enAliases = listOf("glass lid")),
        BilingualEntry("बिना ढक्कन", "Without Lid"),
        BilingualEntry("हैंडल सहित", "With Handle"),
        BilingualEntry("मजबूत", "Strong", hiAliases = listOf("मज़बूत")),
        BilingualEntry("टिकाऊ", "Durable"),
        BilingualEntry("हैवी", "Heavy", hiAliases = listOf("हेवी", "भारी")),
        BilingualEntry("हल्का", "Light", enAliases = listOf("lightweight")),
        BilingualEntry("मोटा", "Thick"),
        BilingualEntry("पतला", "Thin"),
        BilingualEntry("छोटा", "Small", hiAliases = listOf("छोटी")),
        BilingualEntry("मीडियम", "Medium", hiAliases = listOf("मध्यम")),
        BilingualEntry("बड़ा", "Big", hiAliases = listOf("बड़ी"), enAliases = listOf("large")),
        BilingualEntry("मिनी", "Mini"),
        BilingualEntry("जंबो", "Jumbo"),
        BilingualEntry("डीलक्स", "Deluxe"),
        BilingualEntry("सुपर", "Super"),
        BilingualEntry("रॉयल", "Royal"),
        BilingualEntry("क्लासिक", "Classic"),
        BilingualEntry("प्रीमियम", "Premium"),
        BilingualEntry("स्पेशल", "Special"),
        BilingualEntry("स्टैंडर्ड", "Standard"),
        BilingualEntry("रेगुलर", "Regular"),
        BilingualEntry("नया", "New", hiAliases = listOf("नयी", "नई")),
        BilingualEntry("पुराना", "Old", hiAliases = listOf("पुरानी")),
        BilingualEntry("सादा", "Plain", hiAliases = listOf("प्लेन")),
        BilingualEntry("फैंसी", "Fancy"),
        BilingualEntry("डिजाइनर", "Designer", hiAliases = listOf("डिज़ाइनर")),
        BilingualEntry("प्रिंटेड", "Printed"),
        BilingualEntry("मिरर फिनिश", "Mirror Finish"),
        BilingualEntry("मैट फिनिश", "Matte Finish"),
        BilingualEntry("पॉलिश", "Polish", hiAliases = listOf("पालिश")),
        BilingualEntry("कोटिंग", "Coating"),
        BilingualEntry("लेयर", "Layer"),
        BilingualEntry("शुद्ध", "Pure"),
        BilingualEntry("असली", "Original"),
        BilingualEntry("गोल्डन", "Golden", enAliases = listOf("gold")),
        BilingualEntry("सिल्वर", "Silver"),
        BilingualEntry("काला", "Black", hiAliases = listOf("काली")),
        BilingualEntry("लाल", "Red"),
        BilingualEntry("नीला", "Blue", hiAliases = listOf("नीली")),
        BilingualEntry("हरा", "Green", hiAliases = listOf("हरी")),
        BilingualEntry("सफेद", "White", hiAliases = listOf("सफ़ेद")),
        BilingualEntry("पीला", "Yellow", hiAliases = listOf("पीली")),
        BilingualEntry("गुलाबी", "Pink"),
        BilingualEntry("नारंगी", "Orange"),
        BilingualEntry("भूरा", "Brown", hiAliases = listOf("भूरी")),
        BilingualEntry("गोल", "Round"),
        BilingualEntry("चौकोर", "Square"),
        BilingualEntry("अंडाकार", "Oval"),
        BilingualEntry("सेट ऑफ", "Set of"),
        BilingualEntry("पैक ऑफ", "Pack of"),
        BilingualEntry("सेट", "Set"),
        BilingualEntry("पैक", "Pack"),
        BilingualEntry("पीस", "Pcs", hiAliases = listOf("पिस", "नग"), enAliases = listOf("pc", "piece", "pieces")),
        BilingualEntry("जोड़ी", "Pair", hiAliases = listOf("जोडी"), enAliases = listOf("pairs")),
        BilingualEntry("दर्जन", "Dozen", enAliases = listOf("dz")),
        BilingualEntry("नंबर", "No.", hiAliases = listOf("नं.")),
        BilingualEntry("साइज", "Size", hiAliases = listOf("साइज़")),
        BilingualEntry("लीटर", "Litre", hiAliases = listOf("लिटर"), enAliases = listOf("liter", "liters", "litres", "ltr")),
        BilingualEntry("किलो", "Kg", hiAliases = listOf("किलोग्राम"), enAliases = listOf("kilo", "kilogram")),
        BilingualEntry("ग्राम", "Gram", enAliases = listOf("gm", "gms", "grams")),
        BilingualEntry("इंच", "Inch", enAliases = listOf("inches")),
        BilingualEntry("सेमी", "Cm"),
        BilingualEntry("वॉट", "Watt", hiAliases = listOf("वाट"), enAliases = listOf("watts")),
        BilingualEntry("साल", "Year", hiAliases = listOf("वर्ष"), enAliases = listOf("years", "yr", "yrs")),
        BilingualEntry("महीने", "Months", hiAliases = listOf("महीना", "माह"), enAliases = listOf("month")),
        BilingualEntry("वारंटी", "Warranty"),
        BilingualEntry("गारंटी", "Guarantee"),
        BilingualEntry("बदली", "Replacement", enAliases = listOf("replace")),
        BilingualEntry("वापसी", "Return"),
        BilingualEntry("खरीदारी", "Purchase", enAliases = listOf("sale", "bought")),
        BilingualEntry("जमा", "Deposit", enAliases = listOf("paid", "credited")),
        BilingualEntry("भुगतान", "Payment"),
        BilingualEntry("नकद", "Cash"),
        BilingualEntry("उधार", "Credit"),
        BilingualEntry("बकाया", "Balance", enAliases = listOf("due", "pending")),
        BilingualEntry("बिल", "Bill", enAliases = listOf("invoice")),
        BilingualEntry("आइटम", "Item", enAliases = listOf("items")),
        BilingualEntry("सामान", "Goods"),
        BilingualEntry("बर्तन", "Utensils", enAliases = listOf("utensil")),
        BilingualEntry("ढक्कन", "Lid", enAliases = listOf("cover")),
        BilingualEntry("हैंडल", "Handle"),
        BilingualEntry("बेस", "Base"),
        BilingualEntry("बॉटम", "Bottom"),
        BilingualEntry("स्टैंड", "Stand"),
        BilingualEntry("सही", "Ok"),
        BilingualEntry("सहित", "With", hiAliases = listOf("के साथ"), enAliases = listOf("with")),
        BilingualEntry("बिना", "Without", enAliases = listOf("without")),
        BilingualEntry("और", "And", hiAliases = listOf("व", "एवं", "तथा"), enAliases = listOf("and")),
        BilingualEntry("या", "Or", enAliases = listOf("or")),
        BilingualEntry("के लिए", "For", enAliases = listOf("for")),
        BilingualEntry("में", "In", enAliases = listOf("in")),
        BilingualEntry("पर", "Per", hiAliases = listOf("प्रति"), enAliases = listOf("per")),
        BilingualEntry("से", "From", enAliases = listOf("from"))
    )

    private val hiToEnMap: Map<String, String> = buildMap {
        this@BilingualCatalog.entries.forEach { e ->
            putIfAbsent(e.hi.trim(), e.en)
            e.hiAliases.forEach { alias -> putIfAbsent(alias.trim(), e.en) }
        }
    }

    private val enToHiMap: Map<String, String> = buildMap {
        this@BilingualCatalog.entries.forEach { e ->
            putIfAbsent(e.en.trim().lowercase(Locale.ROOT), e.hi)
            e.enAliases.forEach { alias -> putIfAbsent(alias.trim().lowercase(Locale.ROOT), e.hi) }
        }
    }

    private val maxHiPhraseWords: Int = hiToEnMap.keys.maxOfOrNull { it.split(' ').size } ?: 1
    private val maxEnPhraseWords: Int = enToHiMap.keys.maxOfOrNull { it.split(' ').size } ?: 1

    private val hiFillerPostpositions = setOf("का", "की", "के", "को")
    private val enFillerConnectors = setOf("of", "the", "a", "an")

    private val leadingPunctRegex = Regex("""^([(\[{"'“‘•·\-+]+)(.*)$""")
    private val trailingPunctRegex = Regex("""^(.*?)([)\]}"'”’.,:;!?/\-+]+)$""")

    private val inlineUnitRegex = Regex(
        """^(\d+(?:\.\d+)?)(l|ltr|ltrs|ml|kg|g|gm|gms|w|kw|cm|mm|in|pc|pcs)$""",
        RegexOption.IGNORE_CASE
    )

    const val OTHER_MAIN_CATEGORY_KEY = "__other_metal__"

    private fun stripEdgePunct(token: String): Triple<String, String, String> {
        var core = token
        var prefix = ""
        var suffix = ""

        leadingPunctRegex.matchEntire(core)?.let {
            prefix = it.groupValues[1]
            core = it.groupValues[2]
        }
        if (core.isNotEmpty()) {
            trailingPunctRegex.matchEntire(core)?.let {
                core = it.groupValues[1]
                suffix = it.groupValues[2]
            }
        }
        return Triple(prefix, core, suffix)
    }

    private fun translateInlineUnitToken(core: String, lang: AppLanguage): String? {
        val m = inlineUnitRegex.matchEntire(core) ?: return null
        val num = m.groupValues[1]
        val unit = m.groupValues[2].lowercase(Locale.ROOT)
        return if (lang == AppLanguage.HI) {
            when (unit) {
                "l", "ltr", "ltrs" -> "$num लीटर"
                "ml" -> "$num ml"
                "kg" -> "$num किलो"
                "g", "gm", "gms" -> "$num ग्राम"
                "w" -> "$num वॉट"
                "cm" -> "$num सेमी"
                "in" -> "$num इंच"
                "pc", "pcs" -> "$num पीस"
                else -> null
            }
        } else {
            when (unit) {
                "l", "ltr", "ltrs" -> "${num}L"
                "w" -> "${num}W"
                "pc" -> "$num Pc"
                "pcs" -> "$num Pcs"
                else -> "$num$unit"
            }
        }
    }

    private fun translateCompositeOrSlashToken(core: String, lang: AppLanguage): String? {
        val sep = when {
            core.contains('/') -> '/'
            core.contains('-') && (lang == AppLanguage.HI && enToHiMap[core.lowercase(Locale.ROOT)] == null ||
                lang == AppLanguage.EN && hiToEnMap[core] == null) -> '-'
            else -> return null
        }
        val parts = core.split(sep)
        if (parts.size < 2) return null
        var anyTranslated = false
        val translatedParts = parts.map { part ->
            val p = part.trim()
            if (p.isEmpty()) {
                p
            } else {
                val mapped = if (lang == AppLanguage.EN) {
                    hiToEnMap[p]
                } else {
                    enToHiMap[p.lowercase(Locale.ROOT)]
                } ?: translateInlineUnitToken(p, lang)
                if (mapped != null) {
                    anyTranslated = true
                    mapped
                } else {
                    p
                }
            }
        }
        return if (anyTranslated) {
            val joiner = if (sep == '/') "/" else "-"
            translatedParts.joinToString(joiner)
        } else null
    }

    private fun translateSegment(rawSegment: String, lang: AppLanguage): String {
        val cleaned = rawSegment.trim().replace(Regex("\\s+"), " ")
        if (cleaned.isEmpty()) return ""

        // 1. Direct full-string match (fastest path)
        if (lang == AppLanguage.EN) {
            hiToEnMap[cleaned]?.let { return it }
        } else {
            enToHiMap[cleaned.lowercase(Locale.ROOT)]?.let { return it }
        }

        // 2. Greedy multi-word phrase + word-by-word translation
        val rawTokens = cleaned.split(' ')
        val tokenParts = rawTokens.map { stripEdgePunct(it) }
        val result = ArrayList<String>(rawTokens.size)
        val maxWindow = if (lang == AppLanguage.EN) maxHiPhraseWords else maxEnPhraseWords

        var idx = 0
        while (idx < tokenParts.size) {
            var matchedLen = 0
            var matchedText: String? = null

            val maxTry = minOf(maxWindow, tokenParts.size - idx)
            for (len in maxTry downTo 1) {
                // Only merge across tokens that don't have interrupting sentence punctuation in between
                val hasInternalBreak = (0 until len - 1).any { offset ->
                    val p = tokenParts[idx + offset]
                    val nextP = tokenParts[idx + offset + 1]
                    p.third.isNotEmpty() || nextP.first.isNotEmpty()
                }
                if (len > 1 && hasInternalBreak) continue

                val candidateCores = (0 until len).map { tokenParts[idx + it].second }
                if (candidateCores.any { it.isEmpty() }) continue
                val phrase = candidateCores.joinToString(" ")
                val phraseWithDot = if (len == 1 && tokenParts[idx].third == ".") "$phrase." else null

                val lookup = if (lang == AppLanguage.EN) {
                    phraseWithDot?.let { hiToEnMap[it] } ?: hiToEnMap[phrase]
                } else {
                    phraseWithDot?.let { enToHiMap[it.lowercase(Locale.ROOT)] }
                        ?: enToHiMap[phrase.lowercase(Locale.ROOT)]
                }

                if (lookup != null) {
                    matchedLen = len
                    matchedText = lookup
                    // If the dot was consumed by the dictionary key (e.g. "No." -> "नंबर"), omit duplicate dot suffix
                    if (phraseWithDot != null && (if (lang == AppLanguage.EN) hiToEnMap[phraseWithDot] != null else enToHiMap[phraseWithDot.lowercase(Locale.ROOT)] != null)) {
                        val firstPrefix = tokenParts[idx].first
                        result.add("$firstPrefix$lookup")
                        idx += 1
                        matchedLen = -1
                    }
                    break
                }
            }

            if (matchedLen == -1) continue
            if (matchedLen > 0 && matchedText != null) {
                val firstPrefix = tokenParts[idx].first
                val lastSuffix = tokenParts[idx + matchedLen - 1].third
                result.add("$firstPrefix$matchedText$lastSuffix")
                idx += matchedLen
            } else {
                val (prefix, core, suffix) = tokenParts[idx]
                if (core.isEmpty()) {
                    result.add(rawTokens[idx])
                } else if (lang == AppLanguage.EN && core in hiFillerPostpositions && prefix.isEmpty() && suffix.isEmpty()) {
                    // Skip Hindi filler postpositions ("का", "की", "के") so "पीतल का लोटा" -> "Brass Lota"
                } else if (lang == AppLanguage.HI && core.lowercase(Locale.ROOT) in enFillerConnectors && prefix.isEmpty() && suffix.isEmpty()) {
                    // Skip English articles/fillers ("of", "the", "a", "an") so "Thali Set of 6" -> "थाली सेट 6"
                } else {
                    val unitOrSlash = translateInlineUnitToken(core, lang)
                        ?: translateCompositeOrSlashToken(core, lang)
                    result.add(prefix + (unitOrSlash ?: core) + suffix)
                }
                idx += 1
            }
        }

        return result.joinToString(" ").trim()
    }

    /**
     * Displays product names, brands, main categories, sub-categories, and units exactly
     * as entered in the admin app (no word-by-word dictionary translation), while keeping
     * clean Amazon/Flipkart Title Case formatting for English text.
     */
    fun localizeCatalogText(raw: String, @Suppress("UNUSED_PARAMETER") lang: AppLanguage): String {
        val trimmed = raw.trim().replace(Regex("\\s+"), " ")
        if (trimmed.isEmpty()) return ""
        return FormatUtils.formatCatalogTitleCase(trimmed)
    }

    /**
     * Displays multi-line product descriptions exactly as entered in the admin app
     * (no word-by-word dictionary translation), formatted in readable Sentence Case.
     */
    fun localizeDescriptionText(raw: String, @Suppress("UNUSED_PARAMETER") lang: AppLanguage): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return ""
        return FormatUtils.formatCatalogSentenceCase(trimmed)
    }

    /**
     * Displays ledger/transaction item descriptions and notes exactly as entered
     * in the admin app (no word-by-word dictionary translation).
     */
    fun localizeTransactionText(raw: String?, @Suppress("UNUSED_PARAMETER") lang: AppLanguage): String {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isEmpty()) return ""
        return trimmed.lines()
            .joinToString("\n") { line ->
                val cleanLine = line.trim().replace(Regex(" {2,}"), " ")
                if (cleanLine.isEmpty()) "" else FormatUtils.formatCatalogTitleCase(cleanLine)
            }
    }

    /**
     * Internal search-only bilingual helper so customers can still find products and
     * ledger entries by typing or speaking either Hindi or English keywords without
     * altering any visible text on screen.
     */
    fun translateForSearch(raw: String?, lang: AppLanguage): String {
        val trimmed = raw?.trim()?.replace(Regex("\\s+"), " ").orEmpty()
        if (trimmed.isEmpty()) return ""
        return translateSegment(trimmed, lang)
    }

    /**
     * Normalizes category and metal labels across case and Hindi/English variants
     * (e.g. "Steel", "steel", "Stainless Steel", "स्टील", "स्टेनलेस स्टील", "पीतल की थाली" -> "brass thali")
     * so catalog filter chips and category shelves never show duplicates.
     */
    fun canonicalFilterKey(raw: String?): String {
        val trimmed = raw?.trim()?.replace(Regex("\\s+"), " ").orEmpty()
        if (trimmed.isEmpty()) return ""
        val asEn = translateSegment(trimmed, AppLanguage.EN)
        return asEn.trim().lowercase(Locale.ROOT)
    }

    /**
     * Normalizes a product's metal_type (Main Category). Blank/null or explicit "अन्य"/"Other"
     * safely maps to OTHER_MAIN_CATEGORY_KEY so no product is ever lost or duplicated.
     */
    fun canonicalMainCategoryKey(rawMetalType: String?): String {
        val key = canonicalFilterKey(rawMetalType)
        return if (key.isEmpty() || key == "other" || key == "अन्य") {
            OTHER_MAIN_CATEGORY_KEY
        } else {
            key
        }
    }

    fun getSimilarProducts(target: Product, allProducts: List<Product>, limit: Int = 8): List<Product> {
        val targetCat = canonicalFilterKey(target.category)
        val targetMetal = canonicalFilterKey(target.metalType)
        return allProducts
            .asSequence()
            .filter { it.id != target.id }
            .sortedByDescending { candidate ->
                var score = 0
                if (targetCat.isNotEmpty() && canonicalFilterKey(candidate.category) == targetCat) score += 4
                if (targetMetal.isNotEmpty() && canonicalFilterKey(candidate.metalType) == targetMetal) score += 2
                if (candidate.inStock) score += 1
                score
            }
            .take(limit)
            .toList()
    }

    private val voiceStopWords = setOf(
        // Hindi conversational filler words
        "मुझे", "मुझको", "हमें", "हमको", "मेरा", "मेरी", "मेरे", "अपना", "कोई", "एक",
        "चाहिए", "चाहिये", "दिखाओ", "दिखाइए", "दिखा", "दिखाना", "बताओ", "बताइए", "बता",
        "दो", "दीजिए", "देना", "लेना", "खरीदना", "खोजो", "खोजिए", "ढूंढो", "ढूंढिए", "ढूंढ",
        "सर्च", "करो", "करिए", "करना", "वाला", "वाली", "वाले", "कितने", "कितना", "क्या",
        "कहाँ", "कहां", "रेट", "प्राइस", "कीमत", "दाम", "है", "हैं", "हो", "था", "थी",
        "का", "की", "के", "को", "में", "से", "पर", "और", "या", "भी", "तो", "भाई", "भैया",
        "दुकान", "बर्तन", "सामान", "ज़रा", "जरा", "प्लीज", "प्लीज़",
        // English conversational filler words
        "i", "want", "to", "buy", "show", "me", "give", "find", "search", "for", "need",
        "looking", "price", "rate", "cost", "of", "please", "pls", "a", "an", "the", "in",
        "with", "is", "are", "do", "you", "have", "any", "bro", "sir", "item", "items",
        "utensil", "utensils", "product", "products"
    )

    /**
     * Extracts meaningful catalog search keywords from natural spoken Hindi/English sentences
     * (e.g., "हमें भगौना चाहिए" -> "भगौना", "मुझे पीतल का लोटा दिखाओ" -> "पीतल लोटा").
     */
    fun cleanVoiceSearchQuery(rawSpoken: String): String {
        val cleaned = rawSpoken
            .replace(Regex("""[?,।!."'`~;:|]+"""), " ")
            .trim()
            .replace(Regex("\\s+"), " ")
        if (cleaned.isEmpty()) return ""

        val tokens = cleaned.split(' ')
        val meaningful = tokens.filter { token ->
            val lower = token.trim().lowercase(Locale.ROOT)
            lower.isNotEmpty() && lower !in voiceStopWords
        }

        // Preserve at least the raw text if every spoken word happened to be a stop word
        val joined = if (meaningful.isNotEmpty()) meaningful.joinToString(" ") else cleaned
        return FormatUtils.formatCatalogTitleCase(joined)
    }

    private val synonymGroupByTerm: Map<String, List<String>> = buildMap {
        this@BilingualCatalog.entries.forEach { e ->
            val group = buildList {
                add(e.hi.trim().lowercase(Locale.ROOT))
                add(e.en.trim().lowercase(Locale.ROOT))
                e.hiAliases.forEach { add(it.trim().lowercase(Locale.ROOT)) }
                e.enAliases.forEach { add(it.trim().lowercase(Locale.ROOT)) }
            }.filter { it.isNotEmpty() }.distinct()
            group.forEach { term ->
                val existing = this[term]
                this[term] = if (existing == null) group else (existing + group).distinct()
            }
        }
    }

    /**
     * Expands a single search token into all bilingual & regional local synonyms
     * (e.g. "गंजी" -> ["गंजी", "भगोना", "patila", "भगौना", "गंज", "पतीला", "टोप", "टॉप", ...]).
     */
    fun expandSearchVariants(rawToken: String): List<String> {
        val clean = rawToken.trim().trimStart('#').lowercase(Locale.ROOT)
        if (clean.isEmpty()) return emptyList()
        val out = linkedSetOf(clean)
        synonymGroupByTerm[clean]?.let { out.addAll(it) }
        val en = translateSegment(clean, AppLanguage.EN).lowercase(Locale.ROOT)
        val hi = translateSegment(clean, AppLanguage.HI).lowercase(Locale.ROOT)
        if (en.isNotBlank()) {
            out.add(en)
            synonymGroupByTerm[en]?.let { out.addAll(it) }
        }
        if (hi.isNotBlank()) {
            out.add(hi)
            synonymGroupByTerm[hi]?.let { out.addAll(it) }
        }
        return out.toList()
    }
}
