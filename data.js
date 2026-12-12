/* Card data for เกมวงเหล้า */
/* ================= DATA ================= */
var VOTE = [
  "ที่จะโดนตำรวจเรียกตรวจ","ที่จะลืมของไว้ที่ร้านวันนี้","ที่จะส่งข้อความหาแฟนเก่าตอนเมา","ที่จะรวยก่อนใครในวง",
  "ที่จะไปสายในวันนัดสำคัญ","ที่จะเมาก่อนใคร","ที่จะแต่งงานเป็นคนแรก","ที่จะหลับคาโต๊ะ",
  "ที่จะร้องไห้ตอนดูหนังเศร้า","ที่จะย้ายไปอยู่ต่างประเทศ","ที่จะตอบแชตช้าที่สุด","ที่จะเล่นโทรศัพท์ระหว่างวงเหล้า",
  "ที่จะเปิดร้านกาแฟแล้วเจ๊ง","ที่จะมีลูกเป็นคนแรก","ที่จะหลงทางทั้งที่เปิดแผนที่อยู่","ที่จะโดนมิจฉาชีพหลอก",
  "ที่จะพูดโกหกแล้วโดนจับได้","ที่จะนอนดึกเพราะติดซีรีส์","ที่จะได้เป็นเจ้านายคนแรก","ที่จะมีคนมาจีบบ่อยที่สุด",
  "ที่จะทำของพังบ่อยที่สุด","ที่จะเป็นคนสุดท้ายที่กลับบ้าน"
];
var NEVER = [
  "โดดเรียนหรือโดดงาน","แอบส่องโซเชียลแฟนเก่า","ร้องไห้ในที่ทำงานหรือที่โรงเรียน","ลืมวันเกิดคนสำคัญ",
  "โกหกว่าป่วยเพื่อลางาน","ส่งข้อความผิดคน","หลับบนรถสาธารณะจนนั่งเลยป้าย","เข้าร้านอาหารคนเดียว",
  "ตั้งสเตตัสจิกกัดใครสักคน","ซื้อของออนไลน์ตอนดึกแล้วเสียใจทีหลัง","แกล้งไม่เห็นข้อความของใคร","แอบกินของคนอื่นในตู้เย็น",
  "เมาจนจำอะไรไม่ได้","ร้องเพลงคนเดียวในรถเสียงดังลั่น","ถูกบล็อกหรือบล็อกใครสักคน","ลืมกระเป๋าตังค์ไว้ที่ร้าน",
  "ดูซีรีส์รวดเดียวจบทั้งซีซัน","โกหกเรื่องอายุ","ตัดผมแล้วเสียใจทันที","ไปงานแต่งโดยไม่รู้จักใครเลย",
  "กดลืมรหัสผ่านทุกครั้งที่เข้าแอป","เผลอเรียกครูหรือหัวหน้าว่าแม่หรือพ่อ"
];
// {P} = คนที่ต้องทำ, {Q} = อีกคน (ต้องมีชื่ออย่างน้อย 2 คน)
var DARE = [
  "{P} เล่าเรื่องน่าอายที่สุดในชีวิตให้ทุกคนฟัง","{P} ทำเสียงสัตว์ที่ทุกคนช่วยกันเลือก 10 วินาที",
  "{P} โชว์ท่าเต้นตามเพลงที่คนทางขวาเลือก","{P} เล่าที่มาของรูปล่าสุดในโทรศัพท์",
  "{P} ชมทุกคนในวงคนละหนึ่งประโยค แบบจริงใจ","{P} เลียนแบบท่าทางของ {Q} 15 วินาที ให้ทุกคนตัดสินว่าเหมือนไหม",
  "{P} กับ {Q} เป่ายิ้งฉุบ คนแพ้ดื่ม","{P} ร้องท่อนฮุคเพลงที่ทุกคนเลือก",
  "{P} พูดด้วยสำเนียงอื่นตลอด 3 รอบถัดไป","{P} เล่าสเปกคนในฝันให้ละเอียดที่สุด",
  "{P} ถ่ายเซลฟี่หน้าตลกที่สุด ให้ทุกคนโหวตว่าตลกพอไหม","{P} ห้ามพูดคำว่า \"ใช่\" และ \"ไม่\" 3 รอบ พูดเมื่อไรดื่ม",
  "{P} เลือกคนในวงหนึ่งคน ให้ดื่มพร้อมกัน","{P} กับ {Q} สบตากันให้นานที่สุด ใครหัวเราะก่อนดื่ม",
  "{P} เล่าความลับเล็กๆ ที่ไม่มีใครในวงรู้","{P} แสดงท่าทางเป็นอาชีพหนึ่ง ให้ทุกคนทายใน 30 วินาที",
  "{P} ดื่มด้วยมือที่ไม่ถนัดไปอีก 3 รอบ","{P} ส่งสติกเกอร์ตลกหาเพื่อนที่ไม่ได้คุยกันนานที่สุด",
  "{P} พูดประโยคเดียวให้ {Q} หัวเราะ ถ้าไม่ขำ {P} ดื่ม","{P} เริ่มเรื่องเล่าหนึ่งประโยค ทุกคนต่อกันคนละประโยค ใครติดดื่ม",
  "{P} ยืนขึ้นแล้วประกาศสิ่งที่ภูมิใจที่สุดในชีวิตเสียงดังๆ","{P} ชนแก้วกับทุกคน พร้อมคำอวยพรที่ไม่ซ้ำกัน"
];
var RULES = [
  "ห้ามชี้นิ้วใส่ใคร ใครชี้ดื่ม","ห้ามเรียกชื่อกัน ต้องเรียกทุกคนว่า \"ท่าน\" ใครพลาดดื่ม",
  "ห้ามพูดคำว่า \"อะไร\" ใครพูดดื่ม","ก่อนดื่มต้องกล่าวคำอวยพรหนึ่งประโยค ใครลืมดื่มเพิ่ม",
  "ห้ามหัวเราะ ใครหลุดดื่ม","ลงท้ายทุกประโยคด้วยคำว่า \"จ้ะ\" ใครลืมดื่ม",
  "ห้ามแตะโทรศัพท์ ใครหยิบดื่ม","ต้องถือแก้วด้วยมือที่ไม่ถนัด ใครลืมดื่ม",
  "ห้ามพูดคำว่า \"ไม่\" ใครพูดดื่ม","ห้ามพูดคำว่า \"โอเค\" ใครพูดดื่ม",
  "ทุกครั้งที่มีคนดื่ม ทุกคนต้องพูดว่า \"ชน!\" พร้อมกัน ใครช้าดื่ม","ห้ามไขว้ขา ใครไขว้ดื่ม",
  "ต้องแตะจมูกก่อนพูดทุกครั้ง ใครลืมดื่ม","ห้ามพูดชื่อตัวเอง ต้องเรียกตัวเองว่า \"ข้าพเจ้า\" ใครพลาดดื่ม"
];
var SPECIAL = [
  "ทุกคนชนแก้วพร้อมกัน!","พักดื่มน้ำเปล่าคนละแก้ว","ทุกคนสลับที่นั่งไปทางซ้ายหนึ่งที่",
  "คนที่อายุน้อยที่สุดในวงดื่ม","คนที่ใส่เสื้อสีเข้มดื่ม","คนเปิดการ์ดเลือกสองคนให้ดื่ม",
  "ทุกคนพูดเรื่องดีๆ ของวันนี้คนละหนึ่งประโยค","ใครมาถึงร้านเป็นคนสุดท้ายดื่ม"
];
var PACKS = {gen:"ทั่วไป",bday:"วันเกิด",school:"เพื่อนสมัยเรียน",work:"เพื่อนร่วมงาน",couple:"คู่รัก",mine:"การ์ดของวงเรา"};
var PACKNOTE = {gen:"การ์ดหลักทุกประเภท รวมการ์ดพิเศษ",bday:"แซวและอวยพรเจ้าของวันเกิด",school:"วีรกรรมสมัยเรียน ครู การบ้าน",work:"หัวหน้า ประชุม ไลน์งาน",couple:"สำหรับวงที่มีคู่รัก หรือเดตสองคน",mine:"การ์ดที่วงเพิ่มเองในคลังการ์ด"};
var PACKDATA = {
  bday:[["vote","ที่จะลืมวันเกิดเพื่อนในวงนี้"],["vote","ที่จะจัดเซอร์ไพรส์วันเกิดแล้วพัง"],["vote","ที่จะได้ของขวัญแพงที่สุดในปีนี้"],
    ["never","ฉลองวันเกิดคนเดียว"],["never","แกล้งลืมวันเกิดใครเพื่อเซอร์ไพรส์"],["never","ได้ของขวัญแล้วเอาไปให้คนอื่นต่อ"],
    ["dare","{P} อวยพรเจ้าของวันเกิดให้ซึ้งที่สุด"],["dare","{P} ร้องเพลงแฮปปี้เบิร์ธเดย์ในสไตล์ลูกทุ่ง"],["dare","{P} เล่าความทรงจำที่ดีที่สุดกับเจ้าของวันเกิด"],["dare","{P} ทำนายชีวิตเจ้าของวันเกิดในอีก 10 ปี"],
    ["rule","เจ้าของวันเกิดสั่งให้ใครดื่มก็ได้ รอบละหนึ่งคน"],["special","ทุกคนชนแก้วให้เจ้าของวันเกิด!"]],
  school:[["vote","ที่จะโดนเรียกพบผู้ปกครองบ่อยที่สุด"],["vote","ที่จะลอกการบ้านเพื่อน"],["vote","ที่จะแอบหลับในห้องเรียน"],
    ["never","สอบตกแล้วโกหกที่บ้าน"],["never","ปลอมลายเซ็นผู้ปกครอง"],["never","แอบชอบครูหรืออาจารย์"],["never","หนีเรียนไปเที่ยว"],
    ["dare","{P} เลียนแบบครูที่จำได้มากที่สุด"],["dare","{P} เล่าวีรกรรมสมัยเรียนที่ไม่มีใครรู้"],["dare","{P} ร้องเพลงประจำโรงเรียนให้ได้มากที่สุด"],
    ["rule","ต้องเรียกทุกคนด้วยชื่อเล่นสมัยเรียน ใครพลาดดื่ม"],["special","ทุกคนเล่าชื่อครูที่จำได้คนละหนึ่งคน ใครนึกไม่ออกดื่ม"]],
  work:[["vote","ที่จะลาออกก่อนใคร"],["vote","ที่จะตอบไลน์งานตอนตีสอง"],["vote","ที่จะได้เลื่อนตำแหน่งก่อน"],
    ["never","แอบหลับในห้องประชุม"],["never","ปิดกล้องตอนประชุมออนไลน์แล้วไปทำอย่างอื่น"],["never","บ่นหัวหน้าแล้วหัวหน้าได้ยิน"],["never","ลางานไปสัมภาษณ์งานที่อื่น"],
    ["dare","{P} เลียนแบบท่าทางตอนพรีเซนต์งานของตัวเอง"],["dare","{P} เล่าความผิดพลาดในงานที่ใหญ่ที่สุด"],["dare","{P} ชมเพื่อนร่วมงานในวงคนละหนึ่งเรื่อง"],
    ["rule","ห้ามพูดเรื่องงาน ใครพูดดื่ม"],["rule","ห้ามพูดคำภาษาอังกฤษ ใครพูดดื่ม"]],
  couple:[["vote","ที่จะขอโทษก่อนเวลาทะเลาะกัน"],["vote","ที่จะลืมวันครบรอบ"],["vote","ที่จะแย่งผ้าห่มตอนนอน"],
    ["never","แอบดูมือถือแฟน"],["never","หึงแฟนจากเรื่องเล็กๆ"],["never","แกล้งงอนเพื่อให้แฟนง้อ"],["never","โกหกแฟนเรื่องราคาของที่ซื้อ"],
    ["dare","{P} บอกสามเรื่องที่ชอบในตัว {Q}"],["dare","{P} เล่าความประทับใจแรกที่มีต่อ {Q}"],["dare","{P} กับ {Q} เล่าเดตแรกคนละเวอร์ชัน"],
    ["rule","ต้องเรียกแฟนว่า \"ที่รัก\" ทุกครั้ง ใครลืมดื่ม"],["special","ทุกคู่จับมือกันจนกว่าจะเปิดการ์ดใบถัดไป"]]
};
// cards that only make sense with alcohol: hidden in sober mode
var ALC = {"{P} ดื่มด้วยมือที่ไม่ถนัดไปอีก 3 รอบ":1,"{P} เลือกคนในวงหนึ่งคน ให้ดื่มพร้อมกัน":1,"ก่อนดื่มต้องกล่าวคำอวยพรหนึ่งประโยค ใครลืมดื่มเพิ่ม":1,"ต้องถือแก้วด้วยมือที่ไม่ถนัด ใครลืมดื่ม":1,"ทุกครั้งที่มีคนดื่ม ทุกคนต้องพูดว่า \"ชน!\" พร้อมกัน ใครช้าดื่ม":1,"ที่จะเมาก่อนใคร":1,"เมาจนจำอะไรไม่ได้":1,"ที่จะเล่นโทรศัพท์ระหว่างวงเหล้า":1};
var SOBER_OVR = {"พักดื่มน้ำเปล่าคนละแก้ว":"พักดื่มน้ำเปล่าคนละแก้ว"};
var SWAPS = [
  "ซิทอัพ 5 ครั้ง","ชมคนข้างๆ หนึ่งประโยค","เล่าเรื่องตลกหนึ่งเรื่อง","ทำเสียงสัตว์ที่ทุกคนเลือก 5 วินาที",
  "ร้องเพลงท่อนที่ชอบหนึ่งท่อน","เต้น 10 วินาที","ทำท่าแพลงก์ 15 วินาที","เล่าสิ่งที่ภูมิใจในสัปดาห์นี้",
  "พูดชื่อประเทศให้ครบ 5 ประเทศใน 10 วินาที","ขอบคุณเพื่อนในวงคนหนึ่งในเรื่องที่เขาไม่รู้ตัว",
  "ยืนขาเดียว 15 วินาที","เล่าสิ่งที่อยากทำให้ได้ภายในปีหน้า","ปรบมือให้ตัวเอง 3 ครั้งพร้อมประกาศชื่อดังๆ",
  "ทำหน้าเศร้าที่สุดให้ทุกคนหัวเราะ","ให้เพื่อนวาดหนวดบนแก้มด้วยลิปหรือปากกา","พูดภาษาต่างดาวจนกว่าจะถึงตาถัดไป"
];
var STORY = {
  1:["เล่าเรื่องที่ขำที่สุดที่เกิดขึ้นในเดือนนี้","เล่าอาหารที่ไม่ชอบที่สุด และเพราะอะไร","เล่าความฝันที่แปลกที่สุดที่จำได้",
    "พูดถึงเพลงที่ฟังวนบ่อยที่สุดช่วงนี้","เล่าว่าตอนเด็กอยากเป็นอะไร","เล่าทริปเที่ยวที่ชอบที่สุด",
    "พูดถึงของที่ซื้อมาแล้วไม่ได้ใช้เลย","เล่าครั้งล่าสุดที่หลงทาง","พูดถึงฉายาที่เคยโดนเพื่อนตั้งให้",
    "เล่าความเชื่อแปลกๆ ที่ยังทำอยู่","เล่าเรื่องสัตว์เลี้ยงที่เคยมีหรืออยากมี","พูดถึงหนังหรือซีรีส์ที่ดูซ้ำได้ไม่เบื่อ",
    "เล่าว่าถ้าถูกลอตเตอรี่รางวัลที่ 1 จะทำอะไรก่อน","เล่าเรื่องที่เคยโดนครูดุ","พูดถึงนิสัยของตัวเองที่เพื่อนบ่นบ่อยที่สุด",
    "เล่าว่าเจอเพื่อนในวงนี้ครั้งแรกเป็นยังไง","เล่าเมนูที่ตัวเองทำได้อร่อยที่สุด","พูดถึงความกลัวแปลกๆ ของตัวเอง",
    "เล่าเรื่องที่เคยโกหกพ่อแม่ตอนเด็ก","เล่าว่าวันหยุดในฝันเป็นแบบไหน"],
  2:["เล่าเรื่องที่ทำให้เสียหน้าที่สุดตอนเรียน","เล่าเรื่องเดตที่แย่ที่สุด","พูดถึงสิ่งที่ยังไม่เคยบอกพ่อแม่",
    "เล่าข้อความที่ส่งผิดคนแล้วอยากมุดดินหนี","เล่าครั้งที่เมาแล้วทำเรื่องน่าอายที่สุด","พูดถึงเพื่อนในวงนี้ที่เข้าใจตัวเองที่สุด และเพราะอะไร",
    "เล่าเรื่องที่เคยโดนหลอกจนเสียเงิน","เล่าครั้งที่แอบอิจฉาใครสักคนมากๆ","พูดถึงงานหรือหัวหน้าที่แย่ที่สุดที่เคยเจอ",
    "เล่าเรื่องที่ยังรู้สึกผิดอยู่จนถึงวันนี้","พูดถึงความประทับใจแรกที่มีต่อคนทางซ้ายมือ","เล่าครั้งล่าสุดที่ร้องไห้ และเพราะอะไร",
    "เล่าเรื่องที่เคยทะเลาะกับเพื่อนสนิท","พูดถึงสิ่งที่อยากเปลี่ยนในตัวเองมากที่สุด","เล่าครั้งที่โดนเท หรือเป็นฝ่ายเทคนอื่น",
    "เล่าเรื่องที่เคยแอบทำโดยไม่มีใครในวงรู้","พูดถึงคนที่อยากขอโทษแต่ยังไม่ได้ขอโทษ","เล่าเรื่องที่ทำให้กลัวที่สุดในชีวิต",
    "พูดถึงสิ่งที่ใช้เงินเปลืองที่สุดในชีวิต","เล่าว่าถ้าย้อนเวลาได้ จะกลับไปแก้เรื่องอะไร"],
  3:["พูดถึงคนที่แอบชอบครั้งแรก","เล่าเหตุผลที่เลิกกับแฟนคนล่าสุด","พูดถึงคนที่ยังลืมไม่ได้",
    "เล่าความลับที่ไม่เคยบอกใครในวงนี้","พูดถึงสิ่งที่กลัวที่สุดเกี่ยวกับอนาคต","เล่าครั้งที่รู้สึกเหงาที่สุด",
    "พูดถึงคนที่อยากบอกว่ารัก แต่ยังไม่เคยพูด","เล่าเรื่องที่เสียใจที่สุดในความรัก","พูดถึงสิ่งที่ไม่ชอบในตัวเองแต่ไม่เคยบอกใคร",
    "เล่าครั้งที่เกือบยอมแพ้กับบางอย่าง แล้วผ่านมาได้ยังไง","พูดถึงเพื่อนในวงที่อยากขอบคุณมากที่สุด และเพราะอะไร","เล่าว่าเคยแอบชอบเพื่อนในกลุ่มนี้ไหม",
    "พูดถึงสเปกที่ไม่เคยบอกใคร","เล่าเรื่องที่ยังให้อภัยใครสักคนไม่ได้จนวันนี้","พูดถึงความฝันที่ยังไม่กล้าบอกใคร",
    "เล่าครั้งที่ภูมิใจในตัวเองที่สุด","พูดถึงสิ่งที่อยากให้แฟนในอนาคตรู้เกี่ยวกับตัวเอง","เล่าเรื่องที่เคยโกหกคนในวงนี้",
    "พูดถึงช่วงเวลาที่มีความสุขที่สุดในชีวิต","เล่าว่าถ้าวันนี้เป็นวันสุดท้ายของโลก จะโทรหาใคร"]
};
var LEVELNAME = {1:"เบาๆ",2:"กลาง",3:"ลึก"};
var TYPES = {
  vote:{tag:"ชี้พร้อมกัน",how:"นับ 3-2-1 แล้วทุกคนชี้พร้อมกัน คนโดนชี้เยอะที่สุดดื่ม",swap:true,lead:"ใครมีโอกาสมากที่สุด",color:"var(--vote)",name:"ใครมีโอกาสมากที่สุด"},
  never:{tag:"ฉันไม่เคย",how:"ใครเคยทำมาแล้วดื่ม",swap:true,lead:"ฉันไม่เคย",color:"var(--never)",name:"ฉันไม่เคย"},
  dare:{tag:"ท้าทาย",how:"ไม่ทำ ก็ดื่มแทนได้",swap:false,lead:"",color:"var(--dare)",name:"ท้าทาย"},
  rule:{tag:"กฎประจำรอบ",how:"ใช้ต่อไปจนกว่าจะมีกฎใหม่",swap:false,lead:"",color:"var(--rule)",name:"กฎประจำรอบ"},
  special:{tag:"การ์ดพิเศษ",how:"ทำตามการ์ดทันที",swap:false,lead:"",color:"var(--special)",name:"การ์ดพิเศษ"}
};
var GEN = {vote:VOTE,never:NEVER,dare:DARE,rule:RULES,special:SPECIAL};
var RANKS = [
  ["A","เอซ","ทุกคนดื่ม","ทุกคนในวงดื่มพร้อมกัน"],
  ["2","สอง","เลือกคนดื่ม","คนเปิดไพ่ชี้ใครก็ได้หนึ่งคนให้ดื่ม"],
  ["3","สาม","ดื่มเอง","คนเปิดไพ่ดื่มเอง"],
  ["4","สี่","ผู้หญิงดื่ม","ผู้หญิงทุกคนในวงดื่ม"],
  ["5","ห้า","ขึ้นฟ้า","ทุกคนยกมือขึ้นฟ้า คนสุดท้ายดื่ม"],
  ["6","หก","ผู้ชายดื่ม","ผู้ชายทุกคนในวงดื่ม"],
  ["7","เจ็ด","เจ็ดปรบมือ","นับเลขวนรอบวง เลขที่มีเจ็ดหรือหารเจ็ดลงตัวให้ปรบมือแทน ใครพลาดดื่ม"],
  ["8","แปด","เพื่อนคู่ดื่ม","เลือกคู่หูหนึ่งคน ทุกครั้งที่เราดื่ม คู่หูต้องดื่มด้วย จนกว่าจะมีคนเปิดแปดใบใหม่"],
  ["9","เก้า","คำคล้องจอง","คนเปิดพูดคำหนึ่งคำ ทุกคนพูดคำที่สัมผัสกันวนไป ใครติดหรือซ้ำดื่ม"],
  ["10","สิบ","หมวดหมู่","คนเปิดตั้งหมวด เช่น ยี่ห้อรถ ทุกคนพูดวนไป ใครติดหรือซ้ำดื่ม"],
  ["J","แจ็ค","ตั้งกฎ","คนเปิดตั้งกฎใหม่หนึ่งข้อ ใช้ไปจนจบเกม ใครทำผิดกฎดื่ม"],
  ["Q","ควีน","จ้าวคำถาม","ใครตอบคำถามของคนเปิดไพ่ใบนี้ต้องดื่ม จนกว่าจะมีคนเปิดควีนใบใหม่"],
  ["K","คิง","แก้วกลาง","เทเครื่องดื่มของตัวเองลงแก้วกลางนิดหน่อย คนที่เปิดคิงใบที่สี่ต้องดื่มแก้วกลาง"]
];
var K_SOBER = "คนที่เปิดคิงใบที่สี่ต้องทำบทลงโทษที่ทั้งวงช่วยกันเลือก";
var CATS = {
  "อาหารไทย":["ส้มตำ","ต้มยำกุ้ง","ผัดกะเพรา","ข้าวมันไก่","ผัดไทย","แกงเขียวหวาน","ข้าวเหนียวมะม่วง","หมูกระทะ","ก๋วยเตี๋ยวเรือ","ลาบ","ไก่ทอด","ข้าวขาหมู","ขนมครก","โรตี","หมูปิ้ง","ต้มข่าไก่","ข้าวผัด","สุกี้","ปาท่องโก๋","ชาไทย"],
  "สัตว์":["ช้าง","ยีราฟ","จระเข้","เพนกวิน","ลิง","งู","กบ","ปลาหมึก","จิงโจ้","นกฮูก","แมงมุม","ม้าลาย","หมีแพนด้า","ไก่","เต่า","ฉลาม","ผีเสื้อ","อูฐ","กระต่าย","ยุง"],
  "อาชีพ":["หมอฟัน","ตำรวจ","นักบิน","เชฟ","ช่างตัดผม","วินมอเตอร์ไซค์","ครู","นักร้อง","พยาบาล","ยูทูบเบอร์","ทนายความ","ชาวนา","นักมวย","แอร์โฮสเตส","ไรเดอร์ส่งอาหาร","ช่างไฟ","หมอดู","นักบินอวกาศ","ดีเจ","พนักงานธนาคาร"],
  "ท่าทาง":["ว่ายน้ำ","ขี่ม้า","ตกปลา","เล่นกีตาร์","ทำอาหาร","ถ่ายเซลฟี่","ร้องคาราโอเกะ","ยกน้ำหนัก","ตีแบด","ล้างจาน","แต่งหน้า","ขับรถติด","ไหว้พระ","เต้นบัลเลต์","โดนผีหลอก","เดินแบบ","เล่นโยคะ","ตำส้มตำ","ปีนเขา","เป่าเทียนวันเกิด"],
  "ของรอบตัว":["ร่ม","ไดร์เป่าผม","แปรงสีฟัน","รีโมททีวี","ตู้เย็น","หมอนข้าง","กระทะ","แว่นกันแดด","พัดลม","ที่ชาร์จแบต","รองเท้าแตะ","ไม้กวาด","นาฬิกาปลุก","กุญแจ","ถุงเท้า","ตะเกียบ","หูฟัง","กระเป๋าสตางค์","ยาสีฟัน","ทิชชู"]
};
var SPYPAIRS = [["ข้าวมันไก่","ข้าวหมูแดง"],["ทะเล","สระว่ายน้ำ"],["แมว","เสือ"],["กาแฟ","ชาเย็น"],["เบียร์","ไวน์"],["รถไฟฟ้า","รถเมล์"],["หมอ","พยาบาล"],["ส้มตำ","ยำวุ้นเส้น"],["คอนเสิร์ต","งานวัด"],["เชียงใหม่","เชียงราย"],["มือถือ","แท็บเล็ต"],["ร่ม","เสื้อกันฝน"],["หมอน","ผ้าห่ม"],["ครู","ติวเตอร์"],["ฟุตบอล","บาสเกตบอล"],["งานแต่ง","งานบวช"],["ทุเรียน","ขนุน"],["ร้านสะดวกซื้อ","ซูเปอร์มาร์เก็ต"],["ลอยกระทง","สงกรานต์"],["แฟน","กิ๊ก"],["ไอติม","น้ำแข็งไส"],["หนังผี","หนังตลก"],["คาราโอเกะ","ผับ"],["ตำรวจ","ยาม"],["ภูเขา","น้ำตก"],["หมูกระทะ","ชาบู"]];


/* ---- speech text builders: shared by the page and the voice generator ---- */
function wlNorm(t){return String(t).replace(/3-2-1/g,"สาม สอง หนึ่ง").replace(/[\"\u201c\u201d!]/g,"").replace(/\s+/g," ").trim()}
function wlS(t,sober){ if(!sober) return t; if(SOBER_OVR[t]) return SOBER_OVR[t]; return t.replace(/(^|[^ง])ดื่ม/g,"$1รับโทษ"); }
function wlPartySpeech(type,raw,sober){ var t=(TYPES[type].lead+raw).replace(/\{P\}\s*/g,"").replace(/\{Q\}/g,"อีกคน"); return wlNorm(wlS(t,sober)+". "+wlS(TYPES[type].how,sober)); }
function wlSwapSpeech(p,sober){ return wlNorm((sober?"บทลงโทษ. ":"ทำแทนการดื่ม. ")+p); }
function wlKingSpeech(i,sober){ var r=RANKS[i]; var d=(r[0]==="K"&&sober)?K_SOBER:wlS(r[3],sober); return wlNorm("ไพ่"+r[1]+". "+wlS(r[2],sober)+". "+d); }
function wlSpyReveal(w,lw){ return wlNorm("คำของวงคือ "+w+". คำของคนโกหกคือ "+lw); }
function wlGuessEnd(n){ return wlNorm("หมดเวลา. ทายถูก "+n+" คำ"); }
var WL_STATIC=["เปิดเสียงอ่านการ์ดแล้ว","ความเร็วเสียงแบบนี้","หมดเวลา","ส่งมือถือให้คนถัดไป","ทุกคนดูคำครบแล้ว เริ่มพูดใบ้ได้เลย","นี่คือเสียงไทยที่ใช้อ่านการ์ด"];
function wlPhraseGroups(){
  var seen={}, g={base:[],party:[],partysober:[],story:[],kings:[]};
  function add(grp,t){t=wlNorm(t); if(!seen[t]){seen[t]=1; g[grp].push(t)}}
  WL_STATIC.forEach(function(t){add("base",t)});
  SPYPAIRS.forEach(function(p){add("base",wlSpyReveal(p[0],p[1]));add("base",wlSpyReveal(p[1],p[0]))});
  for(var n=0;n<=60;n++) add("base",wlGuessEnd(n));
  [false,true].forEach(function(sb){
    var grp=sb?"partysober":"party";
    Object.keys(GEN).forEach(function(type){GEN[type].forEach(function(t){add(grp,wlPartySpeech(type,t,sb))})});
    Object.keys(PACKDATA).forEach(function(pk){PACKDATA[pk].forEach(function(a){add(grp,wlPartySpeech(a[0],a[1],sb))})});
    SWAPS.forEach(function(p){add(grp,wlSwapSpeech(p,sb))});
    RANKS.forEach(function(r,i){add("kings",wlKingSpeech(i,sb))});
  });
  [1,2,3].forEach(function(lv){STORY[lv].forEach(function(t){add("story",t)})});
  g.arcade=[]; g.online=[]; g.table=[]; g.cards=[]; g.chips=[]; g.wins=[];
  BOMB_CATS.forEach(function(c){add("arcade","หมวด "+c)});
  [false,true].forEach(function(sb){
    add("arcade",wlS("ตูม! คนที่ถือมือถืออยู่ดื่ม",sb));
    DARE_WHEEL.forEach(function(d){if(!(sb&&/^ดื่ม/.test(d[0]))) add("arcade",wlS(d[1],sb))});
    POKER_EVENTS.forEach(function(s){add("table",wlEventSpeech(wlS(s,sb)))});
    var votes=VOTE.slice();
    Object.keys(PACKDATA).forEach(function(k){PACKDATA[k].forEach(function(a){if(a[0]==="vote") votes.push(a[1])})});
    votes.forEach(function(q){add("online",wlS("ใครมีโอกาสมากที่สุด"+q,sb))});
  });
  WHO_Q.forEach(function(q){add("online",q)});
  WL_ARCADE.forEach(function(q){add("arcade",q)});
  WL_ONLINE.forEach(function(q){add("online",q)});
  Object.keys(PK_CUES).forEach(function(k){PK_CUES[k].forEach(function(q){add("table",q)})});
  PK_R.split("").forEach(function(r,i){
    Object.keys(PK_SUITS_TH).forEach(function(s){add("cards",wlCardName(r+s))});
    add("wins","คู่"+PK_TH[i]);
    PK_WINS.forEach(function(phrases,cat){
      if(cat===9&&i!==12||cat===8&&i===12||(cat===4||cat===8)&&i<3) return;
      phrases.forEach(function(q){add("wins",q.replace("#",PK_TH[i]))});
    });
  });
  for(var i=0;i<=20;i++) add("chips",wlChipWords(i)[0]);
  for(var j=1;j<=9;j++) for(var p=10;p<=100000;p*=10) add("chips",wlChipWords(j*p)[0]);
  ["เอ็ด","ยี่สิบ","ล้าน","ชิป"].forEach(function(w){add("chips",w)});
  g.desk=[];
  Object.values(WL_DESK).forEach(function(list){list.forEach(function(q){add("desk",q)})});
  return g;
}
if(typeof module!=="undefined") module.exports={wlPhraseGroups:wlPhraseGroups};

/* ---- prompts and speech for table and arcade games ---- */
var BOMB_CATS=["ยี่ห้อเบียร์","ยี่ห้อรถยนต์","จังหวัดในไทย","ผลไม้","ชื่อเพลงไทย","อาหารอีสาน","สัตว์สี่ขา","ของในเซเว่น","ประเทศในเอเชีย","อาชีพ","สี","กีฬา","แอปในมือถือ","ขนมไทย","เมนูในร้านส้มตำ","การ์ตูนญี่ปุ่น","ยี่ห้อมือถือ","ของในห้องน้ำ","ที่เที่ยวในกรุงเทพ","ร้านฟาสต์ฟู้ด","เครื่องดื่มไม่มีแอลกอฮอล์","คำที่ขึ้นต้นด้วย ก","คำที่ขึ้นต้นด้วย ส","วงดนตรีไทย","ตัวละครในนิทาน","ของที่พกไปทะเล","อวัยวะในร่างกาย","ยี่ห้อเสื้อผ้า","สิ่งที่มีปีก","เกมในมือถือ","ผัก","เมนูก๋วยเตี๋ยว","ของในครัว","ภาษาต่างๆ","ชื่อเพื่อนในวงนี้ ห้ามซ้ำ"];
var WHO_Q=["นิสัยแย่ที่สุดของตัวเอง","ของที่ซื้อแล้วเสียดายที่สุด","ถ้าได้เงินล้านวันนี้ จะทำอะไรก่อน","เพลงที่แอบฟังแล้วอาย","ความกลัวแปลกๆ ของตัวเอง","ฉายาที่อยากได้","สิ่งแรกที่ทำตอนตื่นนอน","อาหารที่กินได้ทุกวัน","ถ้าเป็นสัตว์ได้ อยากเป็นอะไร","ที่ที่อยากไปที่สุดในชีวิต","ทักษะลับที่ไม่มีใครรู้","สิ่งที่ทำบ่อยตอนอยู่คนเดียว","คำพูดติดปาก","แอปที่เล่นนานที่สุดในแต่ละวัน","ถ้ามีพลังพิเศษได้หนึ่งอย่าง","ความฝันตอนเด็ก","สิ่งที่อยากบอกตัวเองเมื่อห้าปีก่อน","ถ้าต้องเปลี่ยนชื่อเล่น จะเปลี่ยนเป็นอะไร","เรื่องที่ทำให้หัวเราะล่าสุด","สเปกในสามคำ"];
var DARE_WHEEL=[["ดื่ม 1 อึก","ดื่ม 1 อึก"],["ดื่ม 2 อึก","ดื่ม 2 อึก"],["รอดตัว!","รอดตัวไป ไม่ต้องทำอะไร"],["ร้องเพลง","ร้องท่อนฮุคเพลงที่ทุกคนเลือก"],["เต้น 10 วิ","เต้นให้ทุกคนดู 10 วินาที"],["เล่าความลับ","เล่าความลับเล็กๆ หนึ่งเรื่อง"],["ซิทอัพ 5","ซิทอัพ 5 ครั้ง"],["ชมคนข้างๆ","ชมคนข้างๆ ให้ซึ้งที่สุด"],["เลือกคนดื่ม","เลือกใครก็ได้หนึ่งคนให้ดื่ม"],["ทุกคนดื่ม","ทุกคนในวงดื่มพร้อมกัน"],["เสียงสัตว์","ทำเสียงสัตว์ที่ทุกคนเลือก 5 วินาที"],["แพลงก์ 15 วิ","ทำท่าแพลงก์ 15 วินาที"],["หมุนอีกรอบ","หมุนใหม่อีกรอบ"],["คนซ้ายดื่ม","คนทางซ้ายดื่มแทน"]];

// Texas Hold'em hand evaluator: best 5 of 7. Cards like "As","Td","9h".
var PK_R="23456789TJQKA";
var PK_TH=["สอง","สาม","สี่","ห้า","หก","เจ็ด","แปด","เก้า","สิบ","แจ็ค","ควีน","คิง","เอซ"];
var PK_SUITS_TH={s:"โพดำ",h:"โพแดง",d:"ข้าวหลามตัด",c:"ดอกจิก"};
function wlCardName(card){return PK_TH[PK_R.indexOf(card[0])]+PK_SUITS_TH[card[1]]}
function wlEventSpeech(t){return t.replace(/River/g,"ริเวอร์").replace(/blind/g,"บลายด์")}
var WL_ARCADE=["ผู้โชคดีคือ","หมุนอีกครั้ง","ทายถูกแล้ว ไปต่อเลย","เท่ากัน ส่งต่อให้เพื่อนเลย","ทายผิดแล้ว ส่งต่อให้เพื่อนเลย","ทายว่าสูงหรือต่ำ","หมดเวลาแล้ว มาดูคะแนนกัน"];
var WL_ONLINE=["เริ่มโหวตกันเลย","ปิดโหวตแล้ว มาดูผลกัน","เสมอกันเลย","ถึงเวลาเฉลยแล้ว","ใครเป็นคนพิมพ์กันนะ","หมดคำตอบแล้ว","เตรียมตัวให้พร้อม","กดเร็วไปนิด","มาดูว่าใครไวที่สุด","ดูคำของตัวเอง แล้วเก็บไว้เป็นความลับ","ได้ผู้โชคดีแล้ว","เริ่มหมุนวงล้อ"];
var WL_DESK={
  names:"ริก บีม บีบี ปิง มีนา ฟ้า จูน นนท์ บอส เอ บี ซี ดี แบงค์ ปอนด์ เจมส์ ต้น มายด์ โอ๊ต น้ำ พลอย แนน บอล พีท มิกซ์ เต้ กาย อาร์ม เบียร์ นัท เจ เบนซ์ ใหม่ แพรว ก้อง เอ็ม ออย แฟน มอส โอม".split(" "),
  shove:["ออลอิน วางหน้าเข้มไว้ก่อนครับ มือสั่นเดี๋ยวเพื่อนรู้","หมดหน้าตักแล้วครับ ที่เหลือใช้บุญล้วน ๆ","เปิดไพ่มาแล้ว อ้าว เมื่อกี้ใครขิงไว้ครับ","ออลอินครับ ขอเสียงคนที่เริ่มเสียดายชิปหน่อย"],
  lead:["ขึ้นนำแล้วครับ ยิ้มได้ แต่อย่าเพิ่งโกย","ตอนนี้นำอยู่ครับ อย่าเพิ่งทัก เดี๋ยวของเสื่อม","ตอนนี้ไพ่ใหญ่สุดครับ เก็บอาการนิดนึง"],
  needs:PK_TH.map(function(r){return "ต้องการ"+r+"เท่านั้นครับ"}),
  beat:["สาม","สอง","หนึ่ง"],
  comeback:["นำมาทั้งทาง โดนแซงตรงหน้าบ้าน","ริเวอร์ใบเดียว คนยิ้มสองคน สลับหน้ากันเลย","เมื่อกี้ใครกำลังลากชิปครับ วางคืนก่อน","โห ใบสุดท้ายเปลี่ยนเจ้าของกองกลางเฉยเลย","ตอนเทิร์นยังเรียกน้อง ตอนนี้ต้องเรียกพี่แล้วครับ"],
  miracle:["ใครสั่งไพ่ด่วนครับ มาส่งทันเวลาพอดี","เหลือทางรอดนิดเดียว ยังจะมุดออกมาได้อีก","โอ้โห สวดบทไหนครับ เพื่อนขอจดหน่อย"],
  hold:["รอดแล้วครับ ยิ้มได้ ที่กลั้นหายใจอยู่ หายใจได้แล้ว","ชิปอยู่ครบ แต่เหงื่อออกไปครึ่งลิตร","เอ้า คนที่บอกว่าเดี๋ยวก็แซง ตอนนี้อยู่ไหนแล้วครับ"],
  chop:["ลุ้นจนคอแห้ง สุดท้ายต่างคนต่างตักคืน","ทำหน้าดุใส่กันตั้งนาน สรุปเป็นหุ้นส่วน","กองกลางมีไว้แบ่งปันครับ รักกันไว้"],
  board:["ไพ่ในมือเอาไว้ถือแก้เขินครับ ไพ่กลางทำงานหมดแล้ว","ไพ่กลางเล่นเอง ชนะเอง พวกเรามาทำอะไรกันครับ"],
  monster:["ไพ่ขนาดนี้ เอากรอบมาใส่ให้หน่อย","โอ้โห ขอเช็กหน่อยครับ สับไพ่หรือเรียงมา"],
  streak:["ชนะติดกันอีกแล้ว สลับเก้าอี้กันไหม เผื่อเป็นที่ฮวงจุ้ย","ชิปทั้งโต๊ะกำลังย้ายบ้านครับ"],
  split:["เสมอกันครับ แบ่งกองกลางเลย"],
  river:["ริเวอร์มาแล้ว","เปิดไพ่ใบสุดท้าย"]
};
var PK_CUES={
  deskMove:["จัดที่นั่งเรียบร้อยแล้ว"],deskSmall:["ลงสมอลบลายด์"],deskBig:["ลงบิ๊กบลายด์"],
  deskCards:["ไพ่กลางตอนนี้"],deskClear:["เก็บไพ่กลางแล้ว"],deskFix:["แก้ไขไพ่กลางแล้ว"],
  deskJudge:["เปิดไพ่แล้ว มาดูผลกันเลย"],deskTie:["ไพ่เท่ากัน แบ่งกองกลางเลย"],deskBoard:["ไพ่กลางใหญ่ที่สุด เสมอกันทุกคน"],
  deskRestore:["ย้อนมือล่าสุดแล้ว ตรวจไพ่อีกครั้งนะ"],
  deskKicker:PK_TH.map(function(rank){return "ชนะกันที่คิกเกอร์"+rank}),
  deskStart:["เริ่มโต๊ะไพ่จริง วางบลายด์ได้เลย"],
  deskHand:["มือถัดไป เลื่อนปุ่มเจ้ามือด้วยนะ","มือใหม่พร้อมแล้ว วางบลายด์กันเลย"],
  deskSeat:["ที่นั่งหนึ่ง","ที่นั่งสอง","ที่นั่งสาม","ที่นั่งสี่","ที่นั่งห้า","ที่นั่งหก","ที่นั่งเจ็ด","ที่นั่งแปด","ที่นั่งเก้า","ที่นั่งสิบ"],
  deskDeal:["เป็นคนแจกไพ่"],deskWin:["ชนะมือนี้"],deskBlind:["บลายด์ตอนนี้"],
  deskRanks:["ชนะด้วยไพ่สูง","ชนะด้วยไพ่คู่","ชนะด้วยสองคู่","ชนะด้วยตอง","ชนะด้วยสเตรท","ชนะด้วยฟลัช","ชนะด้วยฟูลเฮาส์","ชนะด้วยโฟร์การ์ด","ชนะด้วยสเตรทฟลัช","สุดยอด ชนะด้วยรอยัลฟลัช"],
  deskClock:["หมดเวลาระดับนี้แล้ว จบมือค่อยขึ้นบลายด์"],
  roastFold:["ชนะโดยไม่ต้องเปิดไพ่ ฝีมือหรือเพื่อนขี้กลัว","นึกว่าจะได้ดูไพ่ ได้ดูเพื่อนหมอบแทน","โต๊ะนี้เล่นไพ่ หรือแข่งกันพับผ้า"],
  roastRiver:["ริเวอร์ใบเดียว จากเศรษฐีเป็นผู้ชม","ใบสุดท้ายหักมุมยิ่งกว่าละครหลังข่าว"],
  roastSplit:["ลุ้นกันแทบตาย สุดท้ายหารสอง","อุตส่าห์จ้องหน้ากันตั้งนาน เอาชิปคืนไปคนละครึ่ง"],
  roastShow:["ชนะแล้วไม่พอ ต้องขอขิงอีกนิด","อ๋อ เปิดมาให้เพื่อนเจ็บใจเล่น"],
  roastRabbit:["เปิดให้ดูเฉยเฉย ชิปไม่คืนแล้วนะ","รู้งี้ไม่หมอบ คำยอดฮิตประจำโต๊ะ"],
  roastRebuy:["ชิปหมดไม่เป็นไร ใจยังสู้ เพื่อนยังรอ","เติมชิปอีกแล้ว เพื่อนยิ้มกันทั้งโต๊ะ"],
  roastStreak:["เหลือชิปไว้ให้เพื่อนเล่นบ้างก็ได้นะ","มาเล่นกับเพื่อน หรือมาเก็บค่าเช่า"],
  roastTimeout:["รอจนไพ่จะเปลี่ยนสีแล้วจ้า","คิดนานขนาดนี้ นึกว่าคำนวณภาษี"],
  roastBust:["กระเป๋าเบา แต่เรื่องเล่าเพียบ","เมื่อกี้ยังมีชิปอยู่เลย หายไปไหนหมด"],
  roastHigh:["ไพ่สูงก็ชนะได้ แล้วเมื่อกี้ลุ้นอะไรกัน","ชนะด้วยไพ่สูง แค่นี้ก็เอาอยู่"],
  warning:["เหลืออีกห้าวินาที"],bank:["เพิ่มเวลาอีกสิบห้าวินาที"],
  battle:["เปิดไพ่เลย มาลุ้นกัน","ลุ้นกันทั้งโต๊ะ ใครจะได้ไป"],
  upset:["โอ้โห พลิกกลับมาชนะได้เฉยเลย","พลิกเกมใบสุดท้าย สุดยอดเลย"],
  timeout:["หมดเวลาแล้ว"],transfer:["เปลี่ยนเจ้าของโต๊ะแล้ว"],
  start:["พร้อมนะคะ แจกไพ่กันเลย","มาแล้ว ไพ่ตาใหม่","สับไพ่แล้ว ลุยกันเลย"],
  turn:["ถึงตาคุณแล้ว","ตาคุณแล้วนะ"], flop:["เปิดฟล็อปสามใบแรก","มาดูไพ่ฟล็อปกัน"],
  fourth:["มาลุ้นไพ่เทิร์นกัน","เปิดไพ่เทิร์น"],river:["ใบสุดท้ายแล้ว ริเวอร์","เปิดไพ่ริเวอร์"],
  check:["เช็ก","เช็ก ผ่านไปก่อน"],call:["ตามแล้ว","ขอตามด้วย"],fold:["หมอบ","หมอบไปอีกหนึ่ง"],
  raise:["เพิ่มเป็น","เกทับเป็น"],allin:["ออลอิน หมดหน้าตัก","โอ้โห ออลอิน"],
  show:["เปิดไพ่กันเลย","มาลุ้นกัน ใครจะชนะ"],split:["เสมอกัน แบ่งกองกลาง","กินกันไม่ลง แบ่งชิปกันไป"],
  side:["มีผู้ชนะกองข้างด้วย"],uncontested:["หมอบกันหมด รับชิปไปเลย","เก็บกองกลางไปคนเดียวเลย"],
  cancel:["ยกเลิกมือนี้ คืนชิปทุกคน"],warn:["อีกหนึ่งนาที บลายด์จะขึ้นแล้ว"],
  level:["บลายด์ขึ้นแล้ว จากนี้เป็น"],next:["มือหน้าขึ้นบลายด์"],free:["เติมชิปเรียบร้อย"],
  pause:["พักเวลาบลายด์"],resume:["เดินเวลาต่อ"],vs:["กับ"]
};
// One complete line per hand where possible. Only a second pair needs a suffix.
var PK_WINS=[
  ["ชนะด้วยไพ่สูง #","#สูง เอาอยู่"],
  ["ชนะด้วยคู่#","คู่# ชนะไปเลย"],
  ["ได้สองคู่ คู่#","สองคู่มาแล้ว คู่#"],
  ["โอ้โห ชนะด้วยตอง#","นี่ไง ตอง# มาเต็ม"],
  ["เรียงสวย สเตรทถึง#","มาแล้ว สเตรทถึง#"],
  ["มาแล้ว ฟลัชสูงสุด#","ดอกเดียวกันทั้งมือ ฟลัช#สูง"],
  ["สุดจัด ฟูลเฮาส์ ตอง#","เฮกันหน่อย ฟูลเฮาส์ ตอง#"],
  ["เหลือเชื่อ สี่ใบเหมือนกัน โฟร์การ์ดหน้า#","โอ้โห โฟร์การ์ดหน้า# มาเต็มเลย"],
  ["จัดไป สเตรทฟลัชถึง#","สุดยอด สเตรทฟลัชถึง#"],
  ["สุดยอด รอยัลฟลัช ไพ่ใหญ่ที่สุดมาแล้ว","เฮทั้งโต๊ะ รอยัลฟลัช ที่สุดของไพ่"]
];
function wlWinLine(sc,variant){
  var cat=sc[0]===8&&sc[1]===12?9:sc[0];
  var words=[PK_WINS[cat][variant%2].replace("#",PK_TH[sc[1]])];
  if(cat===2||cat===6) words.push("คู่"+PK_TH[sc[2]]);
  return words;
}
function wlChipWords(value){
  var n=Math.max(0,Math.floor(Number(value)||0)), parts=[];
  var digits=["ศูนย์","หนึ่ง","สอง","สาม","สี่","ห้า","หก","เจ็ด","แปด","เก้า"];
  if(!Number.isSafeInteger(n))return [];
  if(n<10) return [digits[n]];
  if(n>=1000000){parts=wlChipWords(Math.floor(n/1000000)).concat("ล้าน"); n%=1000000;}
  ["แสน","หมื่น","พัน","ร้อย"].forEach(function(unit,i){
    var place=Math.pow(10,5-i), d=Math.floor(n/place);
    if(d) parts.push(digits[d]+unit);
    n%=place;
  });
  if(n>=10&&n<20) parts.push("สิบ"+(n===10?"":n===11?"เอ็ด":digits[n%10]));
  else {
    if(n>=20) parts.push((n<30?"ยี่":digits[Math.floor(n/10)])+"สิบ");
    if(n%10) parts.push(n%10===1&&parts.length?"เอ็ด":digits[n%10]);
  }
  return parts;
}
function pkScore5(cs){
  var v=cs.map(function(c){return PK_R.indexOf(c[0])}).sort(function(a,b){return b-a}), s=cs.map(function(c){return c[1]});
  var flush=s.every(function(x){return x===s[0]}), uniq=v.filter(function(x,i){return v.indexOf(x)===i}), hi=-1;
  if(uniq.length===5){ if(v[0]-v[4]===4) hi=v[0]; else if(v.join()==="12,3,2,1,0") hi=3; }   // wheel A-5
  var cnt={}; v.forEach(function(x){cnt[x]=(cnt[x]||0)+1});
  var g=Object.keys(cnt).map(Number).sort(function(a,b){return cnt[b]-cnt[a]||b-a}), n=g.map(function(x){return cnt[x]});
  var cat= hi>=0&&flush?8 : n[0]===4?7 : n[0]===3&&n[1]===2?6 : flush?5 : hi>=0?4 : n[0]===3?3 : n[0]===2&&n[1]===2?2 : n[0]===2?1 : 0;
  return [cat].concat(cat===8||cat===4?[hi]:g);
}
function pkCmp(a,b){ for(var i=0;i<Math.max(a.length,b.length);i++){ var d=(a[i]||0)-(b[i]||0); if(d) return d; } return 0; }
function pkBest(cards,picked){
  var best=null, n=cards.length;
  for(var a=0;a<n;a++)for(var b=a+1;b<n;b++)for(var c=b+1;c<n;c++)for(var d=c+1;d<n;d++)for(var e=d+1;e<n;e++){
    var five=[cards[a],cards[b],cards[c],cards[d],cards[e]],sc=pkScore5(five);
    if(!best||pkCmp(sc,best)>0){
      best=sc;
      if(picked){picked.length=0;picked.push.apply(picked,five);}
    }
  }
  return best;
}
var PK_NAMES=["ไพ่สูง","วันแพร์","ทูแพร์","ตอง","สเตรท","ฟลัช","ฟูลเฮาส์","โฟร์การ์ด","สเตรทฟลัช"];
// Called only on the owner's device with the cards that player can see.
function pkHint(hand,board){
  if(!hand||hand.length!==2||!hand[0]||!hand[1])return "";
  var cards=hand.concat(board),ranks=cards.map(function(c){return PK_R.indexOf(c[0])});
  if(!board.length){
    var high=Math.max.apply(null,ranks);
    return ranks[0]===ranks[1]?pkName([1,high]):pkName([0,high])+(hand[0][1]===hand[1][1]?" · ดอกเดียวกัน":"");
  }
  if(cards.length<5)return "";
  var sc=pkBest(cards),labels=[pkName(sc)];
  if(board.length<5&&sc[0]<5){
    if(["h","s","d","c"].some(function(s){return cards.filter(function(c){return c[1]===s}).length===4}))labels.push("ลุ้นฟลัช");
    if(sc[0]<4){
      if(ranks.includes(12))ranks.push(-1);
      for(var lo=-1;lo<=8;lo++){
        if(new Set(ranks.filter(function(r){return r>=lo&&r<lo+5})).size===4){labels.push("ลุ้นสเตรท");break;}
      }
    }
  }
  return labels.join(" · ");
}
function pkName(sc){
  var R=function(i){return ["2","3","4","5","6","7","8","9","10","J","Q","K","A"][i]}, c=sc[0];
  if(c===8&&sc[1]===12) return "รอยัลฟลัช";
  if(c===8||c===4) return PK_NAMES[c]+" ถึง "+R(sc[1]);
  if(c===7||c===3||c===1) return PK_NAMES[c]+" "+R(sc[1]);
  if(c===6) return "ฟูลเฮาส์ "+R(sc[1])+" กับ "+R(sc[2]);
  if(c===2) return "ทูแพร์ "+R(sc[1])+" กับ "+R(sc[2]);
  return PK_NAMES[c]+" "+R(sc[1]);
}
var POKER_EVENTS=["คนที่มีโพแดงในมือดื่ม","ใครหมอบตานี้ดื่ม","ทุกคนที่อยู่ถึง River ดื่มพร้อมกัน","คนชนะตานี้เลือกคนดื่มได้หนึ่งคน","ตานี้ blind เป็นสองเท่า","คนที่แพ้ตอนเปิดไพ่ดื่มสองเท่า","ทุกคนชนแก้วก่อนเริ่มตา","ตานี้ห้ามพูด ใครพูดดื่ม","คนที่ชิปเยอะที่สุดดื่ม","คนที่ถือไพ่คู่ในมือดื่ม"];

/* ---- Poker chip engine (pure: works on a plain state object; the host page drives it) ---- */
// Break an amount into the table's chip values, biggest first. Returns {parts:[[value,count]...], rest}
function pkChips(amount, denoms){
  var ds=denoms.slice().sort(function(a,b){return b-a}), parts=[], left=amount;
  ds.forEach(function(d){ var n=Math.floor(left/d); if(n>0){ parts.push([d,n]); left-=n*d; } });
  return {parts:parts, rest:left};
}
// Starting stack as a handy mix: about the same value in each chip, rest in the biggest that fits
function pkStartMix(stack, denoms){
  var ds=denoms.slice().sort(function(a,b){return a-b}), share=stack/ds.length, cnt={}, used=0;
  ds.forEach(function(d){ cnt[d]=Math.floor(share/d); used+=cnt[d]*d; });
  var left=stack-used;
  ds.slice().reverse().forEach(function(d){ var n=Math.floor(left/d); cnt[d]+=n; left-=n*d; });
  return {parts:ds.slice().reverse().filter(function(d){return cnt[d]>0}).map(function(d){return [d,cnt[d]]}), rest:left};
}
function pkChipText(x){ return x.parts.map(function(p){return p[0]+"×"+p[1]}).join(" · ")+(x.rest?" (+"+x.rest+" ทอนไม่ได้)":""); }

function pkLive(p){ return p.seat.filter(function(id){return p.folded.indexOf(id)<0}); }
function pkCanAct(p,id){ return p.folded.indexOf(id)<0 && p.stacks[id]>0; }
function pkPending(p,id){ return pkCanAct(p,id) && !(p.acted.indexOf(id)>-1 && (p.bets[id]||0)===p.cur); }
function pkNextFrom(p,from,test){ var n=p.seat.length, i=p.seat.indexOf(from); for(var k=1;k<=n;k++){ var id=p.seat[(i+k)%n]; if(test(id)) return id; } return null; }
function pkPost(p,id,amt){ amt=Math.max(0,Math.min(amt,p.stacks[id])); p.stacks[id]-=amt; p.bets[id]=(p.bets[id]||0)+amt; p.total[id]=(p.total[id]||0)+amt; return amt; }
function pkPot(p){ return p.seat.reduce(function(a,id){return a+(p.total[id]||0)},0); }
function pkToCall(p,id){ return Math.max(0,Math.min(p.cur-(p.bets[id]||0), p.stacks[id])); }
function pkMinRaiseTo(p){ return p.cur+p.minR; }

// New hand. prev: the last hand's state or null. order: peers in the room, seat order. cfg: {start,sb,bb}
function pkNewHand(prev, order, cfg, deck){
  var stacks={}, buy={};
  order.forEach(function(id){
    if(prev&&prev.stacks[id]!==undefined){ stacks[id]=prev.stacks[id]; buy[id]=prev.buy[id]; }
    else { stacks[id]=cfg.start; buy[id]=cfg.start; }
  });
  if(prev) Object.keys(prev.stacks).forEach(function(id){ if(stacks[id]===undefined){ stacks[id]=prev.stacks[id]; buy[id]=prev.buy[id]; } }); // keep people who stepped out
  var seat=order.filter(function(id){return stacks[id]>0});
  if(seat.length<2) return null;
  var di=0; if(prev&&prev.dealer){ var pi=prev.seat.indexOf(prev.dealer);
    for(var k=1;k<=prev.seat.length;k++){ var cand=prev.seat[(pi+k)%prev.seat.length]; if(seat.indexOf(cand)>-1){ di=seat.indexOf(cand); break; } } }
  var hands={}; seat.forEach(function(id){ hands[id]=[deck.pop(),deck.pop()]; });
  var n=seat.length, dealer=seat[di], sb=n===2?dealer:seat[(di+1)%n], bb=n===2?seat[(di+1)%2]:seat[(di+2)%n];
  var p={h:(prev&&prev.h||0)+1, seat:seat, dealer:dealer, sb:sb, bb:bb, sbAmt:cfg.sb, bbAmt:cfg.bb, street:0, board:[], hands:hands,
    folded:[], stacks:stacks, buy:buy, bets:{}, total:{}, cur:0, minR:cfg.bb, acted:[], toAct:null, ready:null, last:null, res:null};
  pkPost(p,sb,cfg.sb); pkPost(p,bb,cfg.bb);
  p.cur=Math.max(p.bets[sb]||0,p.bets[bb]||0);
  pkAfter(p, bb);
  return p;
}
// Only the host changes the blind clock. The next hand consumes at most one level.
var PK_LEVELS=[1,2,3,4,6,8,10,15,20,30,40,60,80,100];
function pkClock(base,min,now){
  return {base:base,min:min,i:0,end:now+min*60000,left:min*60000,paused:false};
}
function pkClockLeft(c,now){
  if(!c.min||c.i===PK_LEVELS.length-1) return 0;
  return c.paused?c.left:Math.max(0,c.end-now);
}
function pkClockChange(c,cmd,now){
  c.left=pkClockLeft(c,now);
  if(cmd==="pause"){c.paused=true; c.end=0;}
  if(cmd==="resume"){c.paused=false; c.end=now+c.left;}
  if(cmd==="next"){c.left=0; c.end=0;}
}
function pkClockNext(c,now){
  var next=Object.assign({},c);
  if(c.min&&c.i<PK_LEVELS.length-1&&pkClockLeft(c,now)===0){
    next.i++; next.left=c.min*60000; next.end=now+next.left;
  }
  return next;
}
function pkBlind(c,delta){return c.base*PK_LEVELS[Math.min(PK_LEVELS.length-1,c.i+(delta||0))]}
// A large side pot can pay more than the main pot. Announce the winning
// showdown hand, independent of the payout order, and never inspect folded cards.
function pkResultInfo(p){
  if(!p.res||!p.res.show) return null;
  var best=null, winners=[];
  pkLive(p).forEach(function(id){
    if(!(p.total[id]>0)) return;
    var score=pkBest(p.hands[id].concat(p.board)), cmp=best?pkCmp(score,best):1;
    if(cmp>0){winners=[]; best=score;}
    if(cmp>=0) winners.push(id);
  });
  if(!best) return null;
  var category=best[0]===8&&best[1]===12?9:best[0];
  var side=Object.keys(p.res.pay).some(function(id){return p.res.pay[id]>0&&winners.indexOf(id)<0});
  return {ids:winners,score:best,side:side,tier:[1,1,2,3,3,3,4,4,5,5][category],royal:category===9};
}
// Decide who acts next, or whether the betting round is over.
function pkAfter(p, from){
  var live=pkLive(p);
  if(live.length===1){ p.toAct=null; p.ready="win"; return; }
  var can=live.filter(function(id){return p.stacks[id]>0});
  var pend=can.filter(function(id){return pkPending(p,id)});
  var done = pend.length===0 || can.length===0 || (can.length===1 && (p.bets[can[0]]||0)>=p.cur);
  if(done){ p.toAct=null; p.ready=p.street>=3?"show":"deal"; return; }
  p.toAct=pkNextFrom(p, from, function(id){return pkPending(p,id)});
}
// One action by the player whose turn it is. a: fold|check|call|raise|allin; to: raise-to amount
function pkAct(p, id, a, to){
  if(p.toAct!==id||p.res) return false;
  var bet=p.bets[id]||0, need=p.cur-bet, amt=0;
  if(a==="fold"){ p.folded.push(id); }
  else if(a==="check"){ if(need>0) return false; p.acted.push(id); }
  else if(a==="call"){ if(need<=0){ p.acted.push(id); a="check"; } else { amt=pkPost(p,id,need); p.acted.push(id); } }
  else if(a==="raise"||a==="allin"){
    var maxTo=bet+p.stacks[id];
    to = a==="allin" ? maxTo : Math.min(Math.max(+to||0, pkMinRaiseTo(p)), maxTo);
    if(to<=p.cur){ amt=pkPost(p,id,to-bet); p.acted.push(id); a=to>=maxTo?"allin":"call"; }    // short all-in that does not raise
    else {
      amt=pkPost(p,id,to-bet); if(to-p.cur>=p.minR) p.minR=to-p.cur; p.cur=to; p.acted=[id];
      if(to>=maxTo) a="allin";
    }
  } else return false;
  p.last={p:id,a:a,amt:amt}; p.seq=(p.seq||0)+1;
  pkAfter(p,id);
  return true;
}
function pkNextStreet(p, board5){
  if(p.street>=3) return;
  p.street++; p.board=board5.slice(0,p.street===1?3:p.street===2?4:5);
  p.bets={}; p.cur=0; p.minR=p.bbAmt; p.acted=[]; p.ready=null; p.last=null;
  pkAfter(p,p.dealer);
}
// Showdown or fold-win: pay every pot (side pots included) and record results
function pkSettle(p, board5){
  var live=pkLive(p), pay={}, sc={}, names={};
  p.street=4; p.toAct=null; p.ready=null;
  if(live.length===1){ pay[live[0]]=pkPot(p); }
  else {
    p.board=board5.slice();
    live.forEach(function(id){ sc[id]=pkBest(p.hands[id].concat(p.board)); names[id]=pkName(sc[id]); });
    var levels=[]; p.seat.forEach(function(id){ var t=p.total[id]||0; if(t>0&&levels.indexOf(t)<0) levels.push(t); }); levels.sort(function(a,b){return a-b});
    var prevL=0, carry=0;
    levels.forEach(function(L){
      var amount=carry; p.seat.forEach(function(id){ var t=p.total[id]||0; amount+=Math.max(0,Math.min(t,L)-prevL); });
      var elig=live.filter(function(id){return (p.total[id]||0)>=L});
      prevL=L;
      if(!elig.length){ carry=amount; return; }
      carry=0;
      var best=null; elig.forEach(function(id){ if(!best||pkCmp(sc[id],best)>0) best=sc[id]; });
      var w=elig.filter(function(id){return pkCmp(sc[id],best)===0});
      w.sort(function(a,b){ var n=p.seat.length, da=(p.seat.indexOf(a)-p.seat.indexOf(p.dealer)+n)%n||n, db=(p.seat.indexOf(b)-p.seat.indexOf(p.dealer)+n)%n||n; return da-db; });
      var share=Math.floor(amount/w.length), odd=amount-share*w.length;
      w.forEach(function(id,i){ pay[id]=(pay[id]||0)+share+(i<odd?1:0); });
    });
  }
  Object.keys(pay).forEach(function(id){ p.stacks[id]+=pay[id]; });
  var net={}; p.seat.forEach(function(id){ net[id]=(pay[id]||0)-(p.total[id]||0); });
  var top=Object.keys(pay).sort(function(a,b){return pay[b]-pay[a]});
  p.res={pay:pay, net:net, names:names, show:live.length>1, win:top.filter(function(id){return pay[id]===pay[top[0]]})};
}
// Give everyone's chips back (a hand called off)
function pkCancel(p){ p.seat.forEach(function(id){ p.stacks[id]+=p.total[id]||0; p.total[id]=0; p.bets[id]=0; }); p.street=4; p.toAct=null; p.ready=null; p.res={pay:{},net:{},names:{},show:false,win:[],cancel:true}; }
function pkRebuy(p, id, amount){ p.stacks[id]=(p.stacks[id]||0)+amount; p.buy[id]=(p.buy[id]||0)+amount; }

// The main site's dealer uses the same scoring and chip rules as offline clients.
if(typeof module!=="undefined") Object.assign(module.exports,{
  PK_R,PK_LEVELS,POKER_EVENTS,wlS,pkBest,pkCmp,pkName,pkHint,pkNewHand,pkAct,pkSettle,pkCancel,
  pkClock,pkClockChange,pkClockLeft,pkClockNext,pkBlind,pkAfter,pkLive,pkToCall,
  pkNextStreet,pkResultInfo,pkMinRaiseTo,pkRebuy,pkPot
});
