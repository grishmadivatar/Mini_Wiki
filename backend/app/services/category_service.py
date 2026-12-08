"""Category business logic."""
from typing import Optional

from sqlalchemy.orm import Session

from app.models.category import Category
from app.repositories import category_repository


class DuplicateCategoryError(Exception):
    pass


def create_category(db: Session, *, name: str, description: Optional[str]) -> Category:
    if category_repository.get_by_name(db, name):
        raise DuplicateCategoryError(f"Category '{name}' already exists")
    return category_repository.create(db, name=name, description=description)


def update_category(db: Session, category: Category, *, name: Optional[str], description: Optional[str]) -> Category:
    if name and name != category.name and category_repository.get_by_name(db, name):
        raise DuplicateCategoryError(f"Category '{name}' already exists")
    return category_repository.update(db, category, name=name, description=description)
