export const chapters = [
  "原版短篇",
  "平靜的日常",
  "異常的徵兆",
  "感染擴散",
  "霧港的真相",
  "最後的選擇",
];
// Every location in this table is guaranteed by world generation. The two
// addresses are resolved from the generated roster, never rolled at runtime.
export const cases = [
  {
    id: "list",
    chapter: 1,
    place: "超市",
    label: "領取輪值表",
    text: "林蔭路餵食班，今晚換你。阿禾在紙角畫了兩個小點、一個大點。那是我倆回家的敲門暗號。明天的欄位裡，已經有人替我簽了名。",
  },
  {
    id: "tag",
    chapter: 1,
    place: "公園",
    label: "翻看長椅下的項圈",
    text: "一排小小的齒痕，扣環上刻著「阿禾」。背面貼著一張寄養單。阿禾寫著「兩下快，一下慢。牠怕鑰匙聲，先敲再開。」",
  },
  {
    id: "bell",
    chapter: 1,
    place: "寄養戶",
    label: "按寄養戶對講機",
    text: "「阿禾說接完夜班會來接牠。奇怪，剛有人用她的聲音打來，問我住在哪裡。」",
  },
  {
    id: "log",
    chapter: 2,
    place: "便利店",
    label: "比對夜班簽退簿",
    text: "阿禾把員工證別在記事本上。最後一行字是「鎖住外線。那頭傳來我自己的聲音。」",
  },
  {
    id: "tape",
    chapter: 2,
    place: "停車場",
    label: "倒轉行車紀錄器",
    text: "畫面裡沒有人。雨刷第三次劃過，車上的對講機亮了，喇叭裡有人在唸門牌。",
  },
  {
    id: "radio",
    chapter: 2,
    place: "寵物店",
    label: "檢查寄養錄音帶",
    text: "錄音裡夾著兩小段寂靜。阿禾教過我，手按發話鍵會先有一聲短促的喀噠。自動轉播沒有。",
  },
  {
    id: "ferry",
    chapter: 3,
    place: "避難戶",
    label: "從衣櫃後救出街坊",
    text: "兩個人抱著一隻空籠子。打開夾層，他們帶我找到港務局的撤離名冊。阿禾的名字被人劃掉了。",
  },
  {
    id: "camp",
    chapter: 3,
    place: "停車場",
    label: "核對營地名冊",
    text: "車燈下，剛才救出的街坊在綁帳棚。有人從松川帶來一把發黑的鑰匙，上面寫著「地下泵房」。",
  },
  {
    id: "foil",
    chapter: 4,
    place: "工廠",
    label: "拆取屏蔽網",
    text: "一層細銅網隔開了隔壁機台的噪音。可以用它包住接收器，排除附近電器的干擾。",
  },
  {
    id: "lens",
    chapter: 4,
    place: "寵物店",
    label: "取出超聲換能器",
    text: "訓練用的犬笛有個收音頭。把它和屏蔽網接上，第一次可以在牠們開口之前聽見回音。",
  },
  {
    id: "salt",
    chapter: 4,
    place: "廢屋",
    label: "刮下井沿鹽晶",
    text: "鹽晶像唱針一樣震顫。夾在感測器上，就能讓泵房的磁鎖聽見它熟悉的頻率。",
  },
] as const;
export const transmissions = ["左聲道", "右聲道", "備用線"];
export const departures = [
  {
    id: "stay",
    label: "留下來守住住所",
    name: "燈還亮著",
    text: "我把發射機改成一盞定時亮起的燈。起初只有一隻狗跟著燈光找到我們。第七晚，有人敲了三下門。",
  },
  {
    id: "leave",
    label: "引導居民登船",
    name: "最後一班渡輪",
    text: "把航道座標播完，我們拆掉了岸邊的天線。船開出防波堤，沒有一個人回應霧裡的呼喚。",
  },
  {
    id: "reply",
    label: "保留原聲，反向送回",
    name: "第零號錄音",
    text: "我把阿禾的原聲送回海底電纜。整座城像終於能把氣吐完。黎明時，收音機裡只剩一個女人真正的哭聲。",
  },
] as const;
