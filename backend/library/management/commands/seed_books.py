"""Create the people, works and books already digitised. Safe to run repeatedly."""

from django.core.management.base import BaseCommand

from library.models import Book, Person, Work


class Command(BaseCommand):
    help = "Register the authors, the reviewed work and the three digitised books."

    def handle(self, *args, **opts):
        author, _ = Person.objects.update_or_create(
            slug="mufti-ahmed-mumtaz",
            defaults=dict(name_ur="احمد ممتاز", name_en="Mufti Ahmed Mumtaz",
                          honorific_prefix_ur="حضرت مولانا مفتی", honorific_suffix_ur="صاحب مدظلہ",
                          display_en="Hazrat Mawlana Mufti Ahmad Mumtaz Sahib (may Allah preserve him)",
                          display_ar="فضيلة الشيخ المفتي أحمد ممتاز حفظه الله"),
        )
        usmani, _ = Person.objects.update_or_create(
            slug="mufti-muhammad-taqi-usmani",
            defaults=dict(name_ur="محمد تقی عثمانی", name_en="Mufti Muhammad Taqi Usmani",
                          honorific_prefix_ur="حضرت مولانا مفتی", honorific_suffix_ur="صاحب مدظلہ",
                          display_en="Hazrat Mawlana Mufti Muhammad Taqi Usmani (may Allah preserve him)",
                          display_ar="فضيلة الشيخ المفتي محمد تقي العثماني حفظه الله"),
        )
        reviewed, _ = Work.objects.update_or_create(
            title_ur="غیر سودی بینکاری",
            defaults=dict(title_en="Non-Interest Banking", title_ar="المصرفية غير الربوية", author=usmani),
        )
        publisher = "تعمیرِ معاشرہ، جامعہ خلفائے راشدین، مدنی کالونی، ماری پور، کراچی"
        books = [
            dict(slug="ghair-soodi-bankari-munsifana-jaiza-2", order=1, reviews_work=reviewed,
                 title_ur="«غیر سودی بینکاری» ایک منصفانہ علمی جائزہ",
                 title_en="“Non-Interest Banking”: A Fair Scholarly Review",
                 title_ar="«المصرفية غير الربوية»: دراسة علمية منصفة",
                 subtitle_ur="مقتدر علماء اور اہلِ افتاء حضرات زید مجدہم کی تصدیقات و تائیدات کے ساتھ"),
            dict(slug="chaar-masail", order=2, reviews_work=None,
                 title_ur="چار مسائل", title_en="Four Issues", title_ar="أربع مسائل",
                 subtitle_ur="بینکاری، تکافل، ڈیجیٹل تصویر، کرنسی و ہنڈی"),
            dict(slug="ijara-bunukiya", order=3, reviews_work=reviewed,
                 title_ur="اجارہ بنوکیہ", title_en="Bank Ijarah", title_ar="الإجارة المصرفية",
                 subtitle_ur="بینک سے لیز اور کرایہ پر گاڑی وغیرہ لینے کا حکم",
                 subtitle_en="The ruling on taking a car and the like from a bank on lease and rent",
                 subtitle_ar="حكم استئجار السيارة ونحوها من البنك"),
        ]
        for data in books:
            slug = data.pop("slug")
            Book.objects.update_or_create(slug=slug, defaults=dict(data, author=author, publisher_ur=publisher))
        self.stdout.write(self.style.SUCCESS(f"Seeded {len(books)} books, 2 people, 1 work."))
