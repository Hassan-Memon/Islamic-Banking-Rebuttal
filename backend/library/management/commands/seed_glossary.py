"""Seed the English fiqh glossary. Proposed renderings — a scholar should confirm them in the admin
(Glossary terms) before a whole-book translation run. Existing terms are not overwritten."""

from django.core.management.base import BaseCommand

from library.models import GlossaryTerm

EN = [
    # Contracts and banking
    ("مضاربت", "mudarabah (profit-sharing partnership)", ""),
    ("مضارب", "mudarib (working partner)", ""),
    ("رب المال", "rabb al-mal (capital provider)", ""),
    ("رأس المال", "ra's al-mal (capital)", "also spelt راس المال"),
    ("شرکت", "shirkah (partnership)", ""),
    ("شرکتِ متناقصہ", "diminishing musharakah", ""),
    ("مشارکہ", "musharakah", ""),
    ("مرابحہ", "murabahah (cost-plus sale)", ""),
    ("اجارہ", "ijarah (lease)", ""),
    ("اجارہ بنوکیہ", "bank ijarah", "the bank's leasing product"),
    ("مرابحہ بنوکیہ", "bank murabahah", ""),
    ("موجر", "lessor (mu'jir)", "also موجِر"),
    ("مستاجر", "lessee (musta'jir)", "also مستأجر"),
    ("اجرت", "rent / wage (ujrah)", "rent for property, wage for work"),
    ("بیع", "sale (bay')", ""),
    ("ثمن", "price (thaman)", ""),
    ("مبیع", "the item sold (mabi')", ""),
    ("بیع الوفاء", "bay' al-wafa' (sale with right of redemption)", ""),
    ("الصفقۃ فی الصفقۃ", "a deal within a deal (al-safqah fi al-safqah)", ""),
    ("رہن", "pledge (rahn)", ""),
    ("قرض", "loan (qard)", ""),
    ("امانت", "trust (amanah)", ""),
    ("ضمان", "liability (daman)", ""),
    ("قبضہ", "possession (qabd)", ""),
    ("سیکورٹی ڈپازٹ", "security deposit", ""),
    ("التزامِ تصدق", "undertaking to give in charity (iltizam al-tasadduq)", ""),
    ("تکافل", "takaful", ""),
    ("ہنڈی", "hundi (informal money transfer)", ""),
    ("سود", "interest (riba)", ""),
    ("ربا", "riba", ""),
    ("غرر", "gharar (excessive uncertainty)", ""),
    ("قمار", "gambling (qimar)", ""),
    ("حیلہ", "legal stratagem (hilah)", ""),
    ("غیر سودی بینکاری", "Non-Interest Banking", "title of the book under review"),
    ("مروجہ اسلامی بینکاری", "prevailing Islamic banking", ""),
    # Fiqh method
    ("مفسد عقد", "invalidating the contract (mufsid)", ""),
    ("عقد", "contract ('aqd)", ""),
    ("عرف", "custom ('urf)", ""),
    ("تعامل", "established practice (ta'amul)", ""),
    ("جزئیہ", "specific ruling (juz'iyyah)", ""),
    ("ظاہر الروایہ", "zahir al-riwayah", ""),
    ("فتویٰ", "fatwa", ""),
    ("مفتی بہ", "the position on which fatwa is given (mufta bihi)", ""),
    ("مسئلہ", "issue (mas'alah)", ""),
    ("اقتباس", "quotation", ""),
    ("جائزہ", "review", ""),
    ("تقریظ", "endorsement (taqriz)", ""),
    ("ضمیمہ", "appendix", ""),
    ("فقہاء کرام", "the jurists", ""),
    ("اکابر", "senior scholars (akabir)", ""),
    ("احناف", "the Hanafi scholars", ""),
    # Honorifics — rendered once, consistently
    ("ﷺ", "ﷺ", "keep the symbol"),
    ("رحمہ اللہ", "(may Allah have mercy on him)", "also رحمہ اللہ تعالیٰ"),
    ("رضی اللہ عنہ", "(may Allah be pleased with him)", ""),
    ("مدظلہ", "(may Allah preserve him)", "also مدظلہم / دامت برکاتہم"),
    ("دامت برکاتہم", "(may his blessings continue)", ""),
    ("حضرت مولانا مفتی", "Hazrat Mawlana Mufti", "keep the title in this form"),
    ("صاحب", "Sahib", "after a scholar's name"),
]


class Command(BaseCommand):
    help = "Seed proposed English renderings of fiqh terms and honorifics."

    def handle(self, *args, **opts):
        created = 0
        for term, rendering, note in EN:
            _, was_created = GlossaryTerm.objects.get_or_create(
                term_ur=term, lang="en", defaults={"rendering": rendering, "note": note})
            created += was_created
        self.stdout.write(self.style.SUCCESS(f"{created} glossary terms added ({len(EN) - created} already existed)."))
