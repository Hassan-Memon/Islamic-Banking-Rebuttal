from django.db import migrations

MODES = {"chaar-masail": "primer", "ijara-bunukiya": "dossier"}  # the two جائزہ books keep "review"


def forwards(apps, schema_editor):
    Book = apps.get_model("library", "Book")
    for slug, mode in MODES.items():
        Book.objects.filter(slug=slug).update(reading_mode=mode)


def backwards(apps, schema_editor):
    apps.get_model("library", "Book").objects.filter(slug__in=MODES).update(reading_mode="review")


class Migration(migrations.Migration):
    dependencies = [("library", "0005_reading_mode_and_template")]
    operations = [migrations.RunPython(forwards, backwards)]
