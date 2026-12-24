import type { ReadingPlace } from "../../lib/libraryDesign";
import type { FriendHere } from "../company/friendsHere";

/** An approved buddy who is in the library now. `place`: where they sit; null while they look around. */
export type LibraryFriend = FriendHere<ReadingPlace>;
