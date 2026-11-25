"""
Pagination for list endpoints. Every list endpoint is paginated (CODING-RULES.md section 4).

Usage in an endpoint:

    page = paginate(queryset, page_params)
    return {"items": [...from page.items...], **page.info()}
"""

import math
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from django.db.models import QuerySet
from ninja import Field, Schema

from apps.common import clock

DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100


class PageParams(Schema):
    """Query parameters: ?page=1&page_size=20"""

    page: int = Field(1, ge=1)
    page_size: int = Field(DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE)


class Page[ItemT](Schema):
    """One page of results. `server_time` lets the browser correct its clock."""

    items: list[ItemT]
    count: int
    page: int
    page_size: int
    server_time: datetime


@dataclass
class PageResult:
    items: list[Any]
    count: int
    page: int
    page_size: int

    def info(self) -> dict[str, Any]:
        """Everything a Page response needs except the items."""
        return {
            "count": self.count,
            "page": self.page,
            "page_size": self.page_size,
            "server_time": clock.now(),
        }


def paginate(queryset: QuerySet, page_params: PageParams) -> PageResult:
    """
    Cut one page out of an ordered queryset. A page past the end gives the last page instead,
    so a list that got shorter while someone was on its last page doesn't look empty.
    """
    total_count = queryset.count()
    # An empty list still has one (empty) page.
    last_page = max(1, math.ceil(total_count / page_params.page_size))
    page_number = min(page_params.page, last_page)

    start_index = (page_number - 1) * page_params.page_size
    end_index = start_index + page_params.page_size
    items = list(queryset[start_index:end_index])
    return PageResult(
        items=items,
        count=total_count,
        page=page_number,
        page_size=page_params.page_size,
    )
