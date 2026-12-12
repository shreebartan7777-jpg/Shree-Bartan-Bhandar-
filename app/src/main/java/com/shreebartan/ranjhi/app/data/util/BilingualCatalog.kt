package com.shreebartan.ranjhi.app.data.util

import com.shreebartan.ranjhi.app.data.model.AppLanguage
import com.shreebartan.ranjhi.app.data.model.Product
import java.util.Locale

object BilingualCatalog {

    private val hiToEnMap = mapOf(
        "अन्य बर्तन" to "Other Utensils",
        "कुकर" to "Pressure Cooker",
        "प्रेशर कुकर" to "Pressure Cooker",
        "कड़ाही" to "Kadhai",
        "कढ़ाई" to "Kadhai",
        "तवा" to "Tawa",
        "थाली" to "Thali",
        "थाली सेट" to "Thali Set",
        "डिनर सेट" to "Dinner Set",
        "गिलास" to "Glass",
        "कटोरी" to "Bowl",
        "चम्मच" to "Spoon",
        "टिफिन" to "Tiffin Box",
        "बोतल" to "Bottle",
        "थर्मस" to "Thermos Flask",
        "गैस चूल्हा" to "Gas Stove",
        "मिक्सर" to "Mixer Grinder",
        "स्टील" to "Stainless Steel",
        "पीतल" to "Brass",
        "तांबा" to "Copper",
        "ताँबा" to "Copper",
        "कांसा" to "Bronze / Kansa",
        "एल्युमिनियम" to "Aluminium",
        "लोहा" to "Iron",
        "नॉन-स्टिक" to "Non-Stick",
        "पूजा" to "Pooja Essentials",
        "पूजा सामग्री" to "Pooja Essentials"
    )

    private val enToHiMap = mapOf(
        "other utensils" to "अन्य बर्तन",
        "pressure cooker" to "प्रेशर कुकर",
        "cooker" to "कुकर",
        "kadhai" to "कड़ाही",
        "tawa" to "तवा",
        "thali" to "थाली",
        "thali set" to "थाली सेट",
        "dinner set" to "डिनर सेट",
        "glass" to "गिलास",
        "bowl" to "कटोरी",
        "spoon" to "चम्मच",
        "tiffin" to "टिफिन",
        "bottle" to "बोतल",
        "gas stove" to "गैस चूल्हा",
        "mixer grinder" to "मिक्सर ग्राइंडर",
        "stainless steel" to "स्टील",
        "steel" to "स्टील",
        "brass" to "पीतल",
        "copper" to "तांबा",
        "bronze" to "कांसा",
        "aluminium" to "एल्युमिनियम",
        "aluminum" to "एल्युमिनियम",
        "iron" to "लोहा",
        "non-stick" to "नॉन-स्टिक",
        "pooja" to "पूजा सामग्री",
        "pooja essentials" to "पूजा सामग्री"
    )

    fun localizeCatalogText(raw: String, lang: AppLanguage): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return ""
        val lower = trimmed.lowercase(Locale.ROOT)
        return if (lang == AppLanguage.EN) {
            hiToEnMap[trimmed] ?: trimmed
        } else {
            enToHiMap[lower] ?: trimmed
        }
    }

    /**
     * Normalizes category and metal labels across case and Hindi/English variants
     * (e.g. "Steel", "steel", "Stainless Steel", "स्टील" -> same canonical key)
     * so catalog filter chips never show duplicates.
     */
    fun canonicalFilterKey(raw: String?): String {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isEmpty()) return ""
        val asEn = hiToEnMap[trimmed]
            ?: enToHiMap[trimmed.lowercase(Locale.ROOT)]?.let { hi -> hiToEnMap[hi] }
            ?: trimmed
        return asEn.trim().lowercase(Locale.ROOT)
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
}
