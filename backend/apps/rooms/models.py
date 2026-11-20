"""
Rooms and memberships (DATABASE.md section 4).

The owner is not stored on Room: it's the membership with role `owner`, so
there's only one place to look (one owner per room, enforced by the database).
"""

from django.conf import settings
from django.db import models
from django.db.models import CheckConstraint, Q, UniqueConstraint

ROOM_NAME_MAX_LENGTH = 40
# Sanity range for every tier. The tier's real limit (2–30 in V1, from system
# settings) is checked in the service.
MEMBER_LIMIT_LOWEST = 2
MEMBER_LIMIT_HIGHEST = 500


class Room(models.Model):
    class Visibility(models.TextChoices):
        PRIVATE = "private"
        PUBLIC = "public"

    class Tier(models.TextChoices):
        FREE = "free"

    name = models.CharField(max_length=ROOM_NAME_MAX_LENGTH)
    visibility = models.CharField(max_length=10, choices=Visibility.choices, default=Visibility.PRIVATE)
    invite_code = models.CharField(max_length=20, unique=True)
    member_limit = models.IntegerField()
    # Kept in sync inside the room row lock, for quick "room is full" checks.
    member_count = models.IntegerField(default=0)
    tier = models.CharField(max_length=10, choices=Tier.choices, default=Tier.FREE)
    created_at = models.DateTimeField(auto_now_add=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["visibility", "deleted_at", "created_at"])]
        constraints = [
            CheckConstraint(
                condition=Q(member_limit__gte=MEMBER_LIMIT_LOWEST, member_limit__lte=MEMBER_LIMIT_HIGHEST),
                name="room_member_limit_in_range",
            ),
            CheckConstraint(condition=Q(member_count__gte=0), name="room_member_count_not_negative"),
        ]

    def __str__(self) -> str:
        return f"{self.name} (#{self.pk})"

    @property
    def is_deleted(self) -> bool:
        return self.deleted_at is not None


class RoomMembership(models.Model):
    class Role(models.TextChoices):
        OWNER = "owner"
        MOD = "mod"
        MEMBER = "member"

    room = models.ForeignKey(Room, on_delete=models.PROTECT, related_name="memberships")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="room_memberships"
    )
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.MEMBER)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["user", "role"])]
        constraints = [
            UniqueConstraint(fields=["room", "user"], name="room_membership_one_per_user"),
            UniqueConstraint(
                fields=["room"],
                condition=Q(role="owner"),
                name="room_membership_one_owner_per_room",
            ),
        ]

    def __str__(self) -> str:
        return f"user {self.user_id} is {self.role} of room {self.room_id}"
