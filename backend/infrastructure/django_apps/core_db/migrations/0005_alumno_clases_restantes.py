from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core_db", "0004_sync_application_models"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunSQL(
                    sql=(
                        "ALTER TABLE api_alumno "
                        "ADD COLUMN IF NOT EXISTS clases_restantes integer NOT NULL DEFAULT 0;"
                    ),
                    reverse_sql=migrations.RunSQL.noop,
                ),
            ],
            state_operations=[
                migrations.AddField(
                    model_name="alumno",
                    name="clases_restantes",
                    field=models.IntegerField(default=0),
                ),
            ],
        ),
    ]
