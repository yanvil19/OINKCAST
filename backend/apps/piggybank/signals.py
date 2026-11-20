"""Each user gets a piggy bank when they sign up (oinkcast-v1.md section 1)."""

from typing import Any

from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.accounts.models import User
from apps.piggybank.models import PiggyBank


@receiver(post_save, sender=User)
def create_piggy_bank_for_new_user(sender: type[User], instance: User, created: bool, **kwargs: Any) -> None:
    if created:
        PiggyBank.objects.get_or_create(user=instance)
