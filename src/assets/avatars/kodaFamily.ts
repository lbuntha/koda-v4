import artist from "./koda-family/artist.webp";
import chef from "./koda-family/chef.webp";
import explorer from "./koda-family/explorer.webp";
import koda from "./koda-family/koda.webp";
import reader from "./koda-family/reader.webp";
import scientist from "./koda-family/scientist.webp";

export const kodaFamilyAvatars = [
  { id: "avatar-koda-family-koda", name: "koda", src: koda },
  { id: "avatar-koda-family-reader", name: "reader", src: reader },
  { id: "avatar-koda-family-artist", name: "artist", src: artist },
  { id: "avatar-koda-family-scientist", name: "scientist", src: scientist },
  { id: "avatar-koda-family-explorer", name: "explorer", src: explorer },
  { id: "avatar-koda-family-chef", name: "chef", src: chef },
] as const;
