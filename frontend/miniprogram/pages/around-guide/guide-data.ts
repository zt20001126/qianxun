/** 周边游玩内容；由 scripts/around-guide/prepare-assets.py 生成。 */
import { GUIDE_IMAGE_BASE_URL } from '../../config'

export const GUIDE_CATEGORIES = [
  { id: 'attractions', name: '景点', subtitle: '古镇人文与水乡风景' },
  { id: 'performances', name: '演出', subtitle: '演艺与特色活动' },
  { id: 'food', name: '美食', subtitle: '品味南浔地方风味' },
]

const entries = [
  {
    "id": "nanxun",
    "category": "attractions",
    "title": "南浔古镇",
    "description": "南浔古镇位于浙江省湖州市南浔区，是一座因水而生、因丝而兴的江南古镇。河道穿过街巷，民居沿水而建，石桥连接两岸，白墙黛瓦与河面倒影共同构成了南浔的水乡风貌。\n\n丝绸贸易曾带动南浔的繁荣，也孕育出许多富商家族。如今，游客仍能在小莲庄、嘉业堂藏书楼以及张石铭旧宅等历史建筑中，看到当地的园林文化、藏书传统和中西合璧的建筑特色。游览南浔，既可以走进园林、旧宅了解历史，也可以沿着百间楼河岸漫步，感受水乡街巷中的日常生活。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/nanxun-a6143b9836bfd657.webp",
    "audioUrl": "around-guide-v1/audio/nanxun-9c8238c8b330f89f.mp3"
  },
  {
    "id": "xiaolianzhuang",
    "category": "attractions",
    "title": "小莲庄",
    "description": "小莲庄又称刘园，是晚清南浔富商刘镛的私家园林。刘镛是南浔富商群体“四象”中的代表人物，小莲庄是了解刘氏家族与南浔园林文化的重要去处。\n\n园中以荷池为中心，亭台、曲桥、树木和建筑依水而置，园内还保留有与刘氏家族相关的建筑。游览时，可以沿池边漫步，欣赏不同角度的水景与园林布局。小莲庄与嘉业堂藏书楼相邻，可以结合参观，从园林与藏书两个方面感受南浔的人文传统。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/xiaolianzhuang-7319d8c0a37b0fdc.webp",
    "audioUrl": "around-guide-v1/audio/xiaolianzhuang-1b5fe28cf1259220.mp3"
  },
  {
    "id": "jiaye-library",
    "category": "attractions",
    "title": "嘉业堂藏书楼",
    "description": "嘉业堂藏书楼由刘承干建造，是中国近代具有代表性的私家藏书楼。它与小莲庄相邻，既是一处历史建筑，也承载着南浔重视读书、藏书与刻书的文化记忆。\n\n藏书楼为两层建筑，书楼与庭院、水景相互配合，兼具藏书功能与园林意趣。刘承干曾在这里收藏大量古籍，并从事刻书、印书等活动。参观时，可以留意书楼的建筑布局与周围环境，了解私人藏书在中国近代文化史上的意义。展陈及开放区域以现场为准。",
    "imageLabel": "图片示意",
    "imageUrl": "around-guide-v1/image/jiaye-library-ad6d53a55c824c98.webp",
    "audioUrl": "around-guide-v1/audio/jiaye-library-6a3854e48ede7ae2.mp3"
  },
  {
    "id": "zhang-shiming",
    "category": "attractions",
    "title": "张石铭旧宅",
    "description": "张石铭旧宅又称懿德堂，是南浔富商张石铭的旧居，也是古镇中具有代表性的中西合璧建筑。\n\n旧宅沿袭了江南传统宅院层层递进的布局，同时融入西洋建筑和装饰元素。游览时，可以留意厅堂、庭院、门窗和雕刻等细节，感受传统住宅与外来建筑风格在同一处宅院中的结合。这座宅院不仅展示了南浔丝商家族的生活空间，也反映出近代南浔与外部世界的经济、文化交流。",
    "imageLabel": "图片示意",
    "imageUrl": "around-guide-v1/image/zhang-shiming-264a88a0f9e8c9e3.webp",
    "audioUrl": "around-guide-v1/audio/zhang-shiming-c222fe58e68a0e39.mp3"
  },
  {
    "id": "liushi-tihao",
    "category": "attractions",
    "title": "刘氏梯号",
    "description": "刘氏梯号俗称“红房子”，是南浔刘氏家族的住宅建筑，位于古镇南东街一带。它的特色在于传统江南宅院与西式楼房相结合，其中红砖建筑尤其醒目。\n\n从不同空间可以观察到传统墙体、庭院与西式建筑元素之间的变化。它与张石铭旧宅同属南浔近代丝商建筑的重要代表，适合对历史建筑和中西建筑文化感兴趣的游客参观。",
    "imageLabel": "图片示意",
    "imageUrl": "around-guide-v1/image/liushi-tihao-bee99ab77542df42.webp",
    "audioUrl": "around-guide-v1/audio/liushi-tihao-66d3e4ba5d29266d.mp3"
  },
  {
    "id": "xiangmen",
    "category": "attractions",
    "title": "象门旧藏艺术馆",
    "description": "走进象门旧藏艺术馆，可以从一张床、一幅绣品，看看从前江南人家怎样布置自己的家。\n\n馆里有一件很引人注目的家具，叫作拔步床。站远一点看，床前还有一小片架高的地面，四周围着细密的木雕，像是在屋里又搭了一间小屋。走近些，再看看木雕上的花纹，试着在旁边的刺绣和书画中，找找相似的图案。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/xiangmen-d9f3ccccc327df40.webp",
    "audioUrl": "around-guide-v1/audio/xiangmen-ceb3c61193a9ee85.mp3"
  },
  {
    "id": "jin-residence",
    "category": "attractions",
    "title": "金氏故居",
    "description": "东大街三十八号的金氏故居，由晚清南浔丝商金桐建造，如今这里是南浔家风传承馆。\n\n走进正厅承德堂，不妨先抬头看看。这座厅堂高达九米六，两侧的楹联出自金绍城之手。再往里走，还能读到文物鉴赏家王世襄的童年故事。他的母亲是画家金章，小时候他曾随母亲住在这座宅子里。对他来说，这里就是亲切的外婆家。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/jin-residence-d432c832d277139c.webp",
    "audioUrl": "around-guide-v1/audio/jin-residence-cddee7a508ba324c.mp3"
  },
  {
    "id": "pang-residence",
    "category": "attractions",
    "title": "庞氏旧宅",
    "description": "庞氏旧宅坐落在南浔古镇东大街。整座宅院分为东、中、西三路，西路曾住着一位爱画的收藏家，庞莱臣。\n\n庞莱臣把自己在宜园里收藏书画的地方取名为虚斋。每当有心爱的书画入藏，他便会在作品上钤印。参观庞氏史迹陈列馆时，不妨留心画卷边角的红色印记。小小一方收藏印，能告诉我们，一幅画曾经到过谁的手中。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/pang-residence-287e0761100d916f.webp",
    "audioUrl": "around-guide-v1/audio/pang-residence-264a056752200d84.mp3"
  },
  {
    "id": "zhang-jingjiang",
    "category": "attractions",
    "title": "张静江故居",
    "description": "张静江故居位于南浔古镇东大街，是张静江的出生地。张静江是中国近代历史人物，他的人生经历与近代中国的社会变革有着联系。\n\n故居保留了江南传统宅院的建筑格局。参观时，游客可以在厅堂与庭院之间了解传统民居的空间布局，并结合馆内陈列认识张静江的生平及其所处的时代。游览后，也可以沿东大街向百间楼方向漫步，感受历史宅院与沿河街巷的不同风貌。",
    "imageLabel": "图片示意",
    "imageUrl": "around-guide-v1/image/zhang-jingjiang-6020282e224f46e3.webp",
    "audioUrl": "around-guide-v1/audio/zhang-jingjiang-b030c3d4c7995d39.mp3"
  },
  {
    "id": "wenyuan",
    "category": "attractions",
    "title": "文园",
    "description": "文园是一处具有江南园林特色的游览空间，位于南浔古镇的中心景区一带。园内水面、植物、亭台和传统建筑相互映衬，整体氛围清幽。\n\n游览时，可以沿园路观赏水景与建筑，感受江南园林借水、借景和曲折布局的特点。不同季节的花木与景色会有所变化，适合放慢脚步，边走边看。文园可与小莲庄、嘉业堂藏书楼结合游览；具体开放范围及展陈内容以现场为准。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/wenyuan-cb4794e18d871f5a.webp",
    "audioUrl": "around-guide-v1/audio/wenyuan-6f9eee01125bd19c.mp3"
  },
  {
    "id": "baijianlou",
    "category": "attractions",
    "title": "百间楼",
    "description": "百间楼位于南浔古镇东北部，是沿河分布的传统民居建筑群。民居临水而建，白墙黛瓦、廊檐和石桥沿河展开，是南浔水乡风貌的重要代表。\n\n走在河岸，可以从不同角度欣赏房屋、廊道和水面倒影，也能看到传统街巷与居民生活相伴的景象。沿河慢慢步行，更容易感受到建筑群连续展开的特色。百间楼一带有居民生活，游览和拍照时请保持安静，尊重当地居民的日常生活。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/baijianlou-ae334f6de2f594b8.webp",
    "audioUrl": "around-guide-v1/audio/baijianlou-765eaa4276f7364a.mp3"
  },
  {
    "id": "shen-yinmo",
    "category": "attractions",
    "title": "沈尹默艺术馆",
    "description": "沈尹默艺术馆位于南浔古镇东大街，以近现代学者、诗人、教育家和书法家沈尹默为主题。\n\n艺术馆通过生平、诗歌和书画等相关展陈，介绍沈尹默的人生经历与艺术成就。对书法感兴趣的游客可以留意作品的笔法、结构与不同书体；初次接触书法的游客，也可以从展览介绍入手，了解书法与文字背后的文化。展品、体验项目和开放情况以场馆现场公告为准。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/shen-yinmo-edc68e52ed79f329.webp",
    "audioUrl": "around-guide-v1/audio/shen-yinmo-5653b9289e606fa9.mp3"
  },
  {
    "id": "zhenlianji",
    "category": "performances",
    "title": "枕莲记",
    "description": "《枕莲记》是南浔古镇推出的沉浸式实景戏剧，在小莲庄相关历史建筑空间中演出。演出借助古建筑与人物故事，让观众从另一个角度接近南浔的历史文化。\n\n与坐在固定观众席观看传统舞台剧相比，实景演艺更注重人物、故事与周围环境之间的联系。相关报道提到，剧作涉及南浔丝商创业及辑里湖丝的故事。具体剧情、观演方式及场次以演出方当日安排为准。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/zhenlianji-6e2e91fd4ad311e2.webp",
    "audioUrl": "around-guide-v1/audio/zhenlianji-0350d43900dab75a.mp3"
  },
  {
    "id": "pingtan",
    "category": "performances",
    "title": "丝业会馆评弹",
    "description": "评弹是流行于江南一带的传统曲艺形式，以说唱讲述故事，常伴有弦乐器演奏。柔和的唱腔、叙事的节奏和富有江南韵味的语言，是它鲜明的艺术特色。\n\n南浔丝业会馆既与当地丝业历史有关，也曾举办评弹等演出。游客可以在古建筑空间中欣赏说唱与乐声，感受传统曲艺与水乡文化相结合的氛围。演出曲目、时间和是否需要购票，以现场公告为准。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/pingtan-b8f9e40195958b99.webp",
    "audioUrl": "around-guide-v1/audio/pingtan-57c127c79d8994ed.mp3"
  },
  {
    "id": "nanxun-night",
    "category": "performances",
    "title": "南浔夜宴",
    "description": "《南浔夜宴》是南浔古镇的沉浸式实景演艺项目，通过多个节目串联丝绸、浔商与水乡等地方文化内容。夜间的空间、灯光和表演共同构成观演体验，让游客在游览古镇之余，以演艺的方式了解南浔。\n\n演出内容、地点、场次、票务和开放情况可能变化，建议游览当天查看景区公告。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/nanxun-night-7d0e67ff5bc9d7c7.webp",
    "audioUrl": "around-guide-v1/audio/nanxun-night-ca66757a8a6285e3.mp3"
  },
  {
    "id": "shili-hongzhuang",
    "category": "performances",
    "title": "十里红妆",
    "description": "《十里红妆》是以江南传统婚俗为主题的演艺内容。演出通过服饰、音乐和婚礼场景，展现江南婚嫁文化中的喜庆氛围与礼俗特色。\n\n游客可以从人物服饰、迎亲场景以及伴奏音乐中，感受传统婚俗的艺术呈现。具体情节、演出地点和场次可能调整，请以景区当日公告为准。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/shili-hongzhuang-30ab93b6ec2b7535.webp",
    "audioUrl": "around-guide-v1/audio/shili-hongzhuang-aaf1bfa32b847c73.mp3"
  },
  {
    "id": "sixifuyan",
    "category": "performances",
    "title": "四象浮宴",
    "description": "根据现有宣传资料，“四象浮宴”与南浔历史文化、人物故事及民俗演艺有关。南浔的“四象”通常指当地历史上具有代表性的富商家族，因此这一名称具有南浔商帮文化的背景。\n\n该项目的准确名称、演出形式和具体内容尚待景区确认，请以景区当日公告为准。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/sixifuyan-fb9e978549672103.webp",
    "audioUrl": "around-guide-v1/audio/sixifuyan-07095a93c34cb28e.mp3"
  },
  {
    "id": "water-wedding",
    "category": "performances",
    "title": "水乡婚礼",
    "description": "水乡婚礼是以江南水乡环境与传统婚俗为特色的活动。婚船行于河道，喜服、乐曲与沿河建筑共同营造出喜庆的氛围，让游客从水路场景中感受江南婚嫁文化。\n\n景区举办的水乡婚礼可能以民俗展演或特定活动等形式呈现。游客可以留意婚船、传统服饰与礼俗场景；是否能够参与、活动时间和路线，均以景区当日安排为准。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/water-wedding-fbf35c9b9c2d1e41.webp",
    "audioUrl": "around-guide-v1/audio/water-wedding-fb3b8da1f57e37e8.mp3"
  },
  {
    "id": "xiuhuajin",
    "category": "food",
    "title": "绣花锦",
    "description": "绣花锦是南浔当地具有特色的叶菜，因叶面纹路细密、形态颇有特点而受到关注。它既可以作为家常蔬菜烹饪，也可以与其他食材搭配，呈现不同风味。\n\n品尝时可以留意它的菜叶口感与清香。菜品做法会因季节、食材供应和厨师习惯而不同，清炒、入汤或与其他菜肴搭配都可能见到。",
    "imageLabel": "图片示意",
    "imageUrl": "around-guide-v1/image/xiuhuajin-b145e440b3fbd3cb.webp",
    "audioUrl": "around-guide-v1/audio/xiuhuajin-346ec2798a9522bc.mp3"
  },
  {
    "id": "shuangjiao-noodles",
    "category": "food",
    "title": "双浇面",
    "description": "双浇面是南浔颇具代表性的面食。“双浇”指一碗面搭配两种浇头，常见组合包括爆鱼和酥肉，不同面馆也可能提供其他搭配。\n\n面条、汤底与浇头共同决定一碗面的味道。爆鱼带来鲜香，酥肉增添浓郁口感；浇头的做法和搭配并非完全固定，因此在不同地方品尝到的味道也会有所区别。它既可以作为一顿简单的早餐，也适合在游览古镇时感受南浔的日常饮食风味。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/shuangjiao-noodles-5c5f50bb8bdaad76.webp",
    "audioUrl": "around-guide-v1/audio/shuangjiao-noodles-10d3120cc5d357ae.mp3"
  },
  {
    "id": "smoked-bean-tea",
    "category": "food",
    "title": "熏豆茶",
    "description": "熏豆茶是南浔及周边地区具有特色的传统茶饮，也是当地“三道茶”中的一道咸茶。它以处理过的豆子为主要特色，冲泡时常加入茶叶、芝麻、萝卜干或陈皮等配料，具体配方因家庭和茶馆而异。\n\n与常见清茶不同，熏豆茶既有茶香，也有豆香和配料带来的咸鲜滋味。喝茶时，杯中的豆子与部分配料也可以一同品尝，既是饮茶，也带有待客与分享的意味。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/smoked-bean-tea-75b0ff14f414203a.webp",
    "audioUrl": "around-guide-v1/audio/smoked-bean-tea-9afee028cb690541.mp3"
  },
  {
    "id": "xunti",
    "category": "food",
    "title": "浔蹄",
    "description": "浔蹄是南浔颇具代表性的传统美食。猪蹄经过调味和慢炖，色泽红亮，酱香浓郁，入口软糯，适合与亲友分享。\n\n不同店家的调味和烹制方法各有特点。游览古镇时，不妨搭配米饭或其他清淡小菜，慢慢品尝这道江南家常风味。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/xunti-aff5b2773de2f6ab.webp",
    "audioUrl": "around-guide-v1/audio/xunti-7c0030e4c8fce9ab.mp3"
  },
  {
    "id": "dingsheng-cake",
    "category": "food",
    "title": "定胜糕",
    "description": "定胜糕是江南常见的传统米糕，在南浔古镇也能品尝到。糕点颜色淡粉，口感松软，带有米香与清甜，名字寄托着吉祥美好的祝愿。\n\n逛古镇时，可以买一份尝鲜；不同店家的形状、甜度和馅料可能有所不同，现做现吃更能感受它的松软滋味。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/dingsheng-cake-f194a777816e9606.webp",
    "audioUrl": "around-guide-v1/audio/dingsheng-cake-77a77e7bb5fb387d.mp3"
  },
  {
    "id": "qianzhangbao",
    "category": "food",
    "title": "粉丝千张包",
    "description": "粉丝千张包是湖州一带颇有特色的传统小吃。薄薄的千张包裹肉馅，与粉丝一同放入汤中，豆香、肉香和汤汁相互交融。\n\n热腾腾地端上桌，既可以当作小吃，也适合做一顿简单的正餐。馅料、汤底和配菜会因店家而有所不同。",
    "imageLabel": "AI 示意图",
    "imageUrl": "around-guide-v1/image/qianzhangbao-5ec2d02ede33d164.webp",
    "audioUrl": "around-guide-v1/audio/qianzhangbao-f04997988c7d02b4.mp3"
  }
]

export const GUIDE_ITEMS = entries.map(item => ({
  ...item,
  imageUrl: GUIDE_IMAGE_BASE_URL + item.imageUrl,
  audioUrl: GUIDE_IMAGE_BASE_URL + item.audioUrl,
}))
