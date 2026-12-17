"""Query parameters every list takes."""

from typing import Annotated

from fastapi import Query

from ..listing import Order

Q = Annotated[str | None, Query(max_length=200)]
Sort = Annotated[str | None, Query()]
OrderParam = Annotated[Order, Query()]
PageParam = Annotated[int, Query(ge=1)]
