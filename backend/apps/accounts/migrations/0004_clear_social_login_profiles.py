"""
Drop the Google and Discord profiles allauth saved before Oinkcast stopped keeping them.

Only the account ID (the uid column) is kept, like apps/accounts/signals.py does for new
logins (SECURITY.md section 16). There's no going back: the profiles are gone.
"""

from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor
from django.db.migrations.state import StateApps


def clear_social_login_profiles(apps: StateApps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    social_account_model = apps.get_model("socialaccount", "SocialAccount")
    social_account_model.objects.update(extra_data={})


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0003_index_last_active_at"),
        ("socialaccount", "0006_alter_socialaccount_extra_data"),
    ]

    operations = [
        migrations.RunPython(clear_social_login_profiles, migrations.RunPython.noop),
    ]
