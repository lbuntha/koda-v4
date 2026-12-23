"""How the owner has set out the 3D library.

Stored as the `world.library` system setting, so every device gets it with the
settings and keeps it offline. Mirrors src/lib/libraryDesign.ts.
"""

from typing import Literal

from pydantic import Field, model_validator

from app.models.common import Model

Floor = Literal[0, 1, 2]
ReadingPlace = Literal["table", "tree", "window", "sofa", "cushions", "pod"]


class LibraryShelf(Model):
    category: str = Field(min_length=1, max_length=60)
    colour: str = Field(pattern="^#[0-9a-f]{6}$")
    floor: Floor
    hidden: bool = False


class LibraryPlace(Model):
    id: ReadingPlace
    floor: Floor
    hidden: bool = False


class LibraryHall(Model):
    look: Literal["violet", "garden", "wood", "sea"]
    readers: int = Field(ge=0, le=9)
    places: list[LibraryPlace] = Field(min_length=1, max_length=6)
    shelves: list[LibraryShelf] = Field(max_length=60)

    @model_validator(mode="after")
    def once_each(self):
        names = [s.category for s in self.shelves]
        if len(names) != len(set(names)) or len(self.places) != len({p.id for p in self.places}):
            raise ValueError("Each shelf and each place once.")
        if all(p.hidden for p in self.places):
            raise ValueError("Keep at least one place to read.")
        return self
