const avatarIds = [
  47, 12, 44, 11, 49, 13, 45, 14, 48, 15, 46, 33, 43, 17, 32, 36,
];
export function mediaUrl(src: string) {
  const avatar = /^https:\/\/i\.pravatar\.cc\/160\?img=(\d+)$/.exec(src);
  if (avatar) {
    const i = avatarIds.indexOf(Number(avatar[1]));
    if (i >= 0) return "/demo-media/avatar-" + i + ".jpg";
    const client = [5, 60, 9, 59, 24, 26, 51, 29].indexOf(Number(avatar[1]));
    if (client >= 0) return "/demo-media/client-" + client + ".jpg";
  }
  const work =
    /^https:\/\/picsum\.photos\/seed\/tagx-(\d+)-(\d+)\/800\/600$/.exec(
      src,
    );
  if (work && +work[1] < 16 && +work[2] < 4 + (+work[1] % 3))
    return "/demo-media/work-" + work[1] + "-" + work[2] + ".jpg";
  return src;
}
