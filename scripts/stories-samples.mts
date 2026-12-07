export const genres = [
  { name: "Đời thường", slug: "doi-thuong", description: "Những đổi thay nhỏ trong cuộc sống hằng ngày." },
  { name: "Kỳ ảo", slug: "ky-ao", description: "Những nơi ranh giới giữa thực và mơ trở nên mỏng hơn." },
  { name: "Bí ẩn", slug: "bi-an", description: "Bí mật nằm sau các dấu hiệu tưởng như quen thuộc." },
] as const;

export const samples = [
  {
    title: "Bưu cục cuối mưa", slug: "buu-cuc-cuoi-mua", author: "An Lam", genre: 0, completionStatus: "completed",
    description: "Ngày bưu cục huyện đóng cửa, Mai tìm thấy một túi thư chưa phát. Lá thư cuối cùng đưa cô đến căn nhà có chiếc ghế luôn đặt ngoài hiên.",
    chapters: [
      { title: "Túi thư dưới quầy", content: `Chiều cuối cùng của bưu cục, Mai vặn đồng hồ tường về đúng giờ rồi mới hạ nó xuống. Cái kim phút đã đứng ở số chín từ trận dông hôm kia. Ngoài cửa kính, mưa phủ lên bảng giờ mở cửa một lớp nước mỏng, khiến hàng chữ trông như đang tuột khỏi tờ giấy.

Cô kê hai chiếc ghế lên bàn, gói dấu bưu điện trong một tờ lịch cũ. Căn phòng nhẹ dần đi, chỉ còn tiếng chân cô và tiếng xe tải chở rau ngoài quốc lộ. Trên quầy có một vết tròn sậm màu do ấm nước của mẹ để lại. Mai đã từng nghĩ người ta mua một cái bàn mới là hết nhớ cái bàn cũ. Bây giờ cô biết chuyện không đơn giản đến vậy.

Dưới ngăn kéo thứ ba có một khoảng rỗng mà mọi người thường dùng để giấu ô. Mai đưa tay vào và kéo ra một chiếc túi vải. Dây buộc vẫn thắt nút kép như cách ông phát thư cũ vẫn buộc vào ngày mưa. Trong túi có năm phong bì, bốn cái đã được đóng dấu hoàn trả. Cái còn lại có nét chữ nghiêng và một dòng địa chỉ tưởng dễ tìm: nhà có cây khế, đối diện cầu Cạn.

Cầu Cạn đã bị dỡ để mở đường tới chợ. Nhà có cây khế thì ở huyện này có đến mấy chục. Mai định xếp bức thư cạnh những thứ phải chuyển lên kho. Lúc lật mặt sau, cô nhìn thấy một dòng chữ nhỏ viết đè lên mép keo: nếu tôi đi rồi thì xin gửi cho người vẫn chờ.

Cô bước ra cửa, nhìn con đường mới láng nhựa như vừa được quét một lớp sơn đen. Hôm sau chiếc xe của tỉnh sẽ đến lấy bàn ghế. Mai chỉ còn buổi chiều này. Cô nhấc túi lên vai, lấy chiếc ô duy nhất còn dùng được và khóa cửa từ phía ngoài.

Quán sửa xe ở ngã tư vẫn mở. Ông thợ nghe đến cầu Cạn thì gõ hai lần lên yên xe rồi chỉ về hẻm sau lò bánh. Có một bà vẫn giữ tay vịn bằng gỗ của cây cầu, ông nói, vì hồi trước chồng bà đóng nó. Nếu tìm nhà có cây khế, cứ hỏi bà ấy.

Trong hẻm, mùi bánh mì nóng lẫn với mùi nước mưa. Mai đi qua bốn cánh cửa đã đóng. Ở cuối hẻm có một chiếc ghế đặt sát mái hiên, hướng ra đường. Cô dừng ở đó, gập ô và nghe một giọng nói từ sau cánh cửa hỏi trời đã tạnh chưa.` },
      { title: "Chiếc ghế ngoài hiên", content: `Người mở cửa tên Vân. Bà không hỏi Mai là ai mà đưa cô một chiếc khăn tay, bảo lau tóc trước khi nước chảy xuống sổ. Khi nhìn thấy phong bì, bà dùng ngón tay vuốt một đường từ tên người gửi đến dấu bưu điện. Cử chỉ ấy chậm và cẩn thận như người đang tìm một vết nứt trên đồ gốm.

Người gửi là em trai bà. Mười hai năm trước, anh đi làm ở một xưởng thuyền, hứa về giỗ cha. Về sau bà chỉ biết địa chỉ xưởng qua một người bán cá. Bà không gửi thư hỏi đi đâu, cũng không viết rằng bà giận. Bà chỉ đặt chiếc ghế của anh ra ngoài hiên vào những ngày giỗ để khỏi phải mang thêm ghế trong nhà.

Mai kéo chiếc ghế thứ hai từ trong bếp ra. Bà Vân mở thư từng chút một. Trong phong bì có một ảnh nhỏ chụp cửa xưởng và một trang giấy viết kín. Người em kể về cánh cửa luôn kẹt vào mùa mưa, về món canh chua tự nấu nhạt hơn của mẹ, về lần đứng ở bến xe rồi lại quay đi. Cuối thư anh viết anh có thể về muộn, xin chị cứ ăn cơm trước.

Bà Vân đọc lại câu cuối, đặt tờ giấy xuống và nhấc ấm nước đang sôi. Bà nói hôm nay không phải giỗ ai cả nên hai người có thể uống trà trước khi ăn cơm. Mai ngồi lại. Lần đầu tiên trong buổi chiều, cô thôi nhìn đồng hồ.` },
      { title: "Địa chỉ mới", content: `Sáng hôm sau, xe tải đến đúng giờ. Mai mở bưu cục và giao chìa khóa cho người phụ trách. Khi họ đặt cái bàn lên xe, cô giữ lại tấm lịch đã dùng gói con dấu. Trên một mặt giấy còn trắng, cô viết tên bà Vân, số nhà mới và tên con hẻm vừa được gắn biển.

Bà Vân nhờ cô chuyển một bưu thiếp. Bà không biết xưởng thuyền còn ở địa chỉ cũ hay không. Trên bưu thiếp bà vẽ một chiếc ghế bằng bút bi, viết rằng buổi chiều nhà vẫn có trà, muốn về giờ nào cũng được. Mai tra tên xưởng qua số điện thoại của một hợp tác xã. Xưởng đã đổi chủ, nhưng người chủ mới nhận ra tên người thợ trong ảnh và cho cô địa chỉ của con gái anh.

Bưu thiếp được gửi ở điểm phát thư mới trong siêu thị. Cô nhân viên hỏi có cần ghi mã theo dõi không. Mai gật đầu, chép mã lên mặt sau chiếc vé gửi rồi mang đến nhà bà Vân. Bà kẹp nó giữa hai trang lịch, ngay chỗ đã đánh dấu ngày gieo hạt đậu.

Chiếc ghế vẫn ở ngoài hiên. Hôm ấy trời nắng, bà kéo nó ra xa mái một chút để phơi. Khi Mai chuẩn bị về, bà gọi với theo, nói nếu hôm nào đi qua mà thấy ghế ngoài trời thì cứ ghé vào. Chiều nào bà cũng đun nước, chẳng cần đợi đến ngày giỗ.` },
    ],
  },
  {
    title: "Tiệm trà trên tầng mây", slug: "tiem-tra-tren-tang-may", author: "Minh Thư", genre: 1, completionStatus: "ongoing",
    description: "Trên con dốc cuối làng, Lành mở một quán trà chỉ xuất hiện khi mây xuống thấp. Khách đến đều đánh rơi một điều mà họ tưởng đã quên.",
    chapters: [
      { title: "Khách của buổi sớm", content: `Lành thuê căn nhà gỗ với điều kiện mỗi sáng phải đặt hai chén trà lên bậc cửa. Chủ nhà không giải thích vì sao. Trong làng, người ta thấy chuyện đặt một chén cho mình và một chén cho khách là bình thường, nên Lành cũng không hỏi thêm.

Vào ngày mây hạ thấp ngang hàng rào, một cậu bé đi chân đất bước vào. Cậu uống hết chén thứ hai rồi để lại trên bàn một hạt cườm đỏ. Cậu nói đã nhặt được nó ở trên đường, chỉ không nhớ đường nào. Khi Lành đưa tay cầm hạt cườm, cô nghe tiếng nước chảy dưới đá và tiếng một người đàn bà giục con mình đội mũ trước khi đi chợ.

Sương tản. Cậu bé không còn ngồi trên ghế, chén trà vẫn còn ấm. Lành tìm thấy một dấu chân ướt ở bậu cửa, nhưng bên ngoài không có dấu thứ hai. Cô rửa chén bằng nước suối và đặt hạt cườm vào ngăn kéo đựng tiền lẻ. Đó là vật đầu tiên quán nhận được thay cho tiền.` },
      { title: "Chiếc lọ trên kệ cao", content: `Buổi chiều thứ ba có một người phụ nữ mang theo chiếc rổ rỗng. Bà hỏi quán có thứ trà nào giúp người ta nhớ tên một ngọn núi không. Lành pha trà sao khô mà ông hàng xóm vừa biếu. Trong khi đợi, cô mở ngăn kéo, nhìn hạt cườm đỏ nằm giữa mấy đồng xu.

Người phụ nữ vừa trông thấy hạt cườm đã buông tay khỏi quai rổ. Bà kể lúc bé mình đánh rơi một vòng đeo tay xuống suối và khóc đến nỗi làm người lớn giật mình. Sau này không ai nhớ vòng đó màu gì, chỉ bà còn nhớ. Lành đặt hạt cườm vào đĩa kê chén. Hơi trà bốc lên, và trên cửa sổ có một vệt sáng như mặt nước gợn trong buổi trưa.

Bà mang hạt cườm về. Đổi lại, bà để lại trên kệ cao một chiếc lọ có nắp. Bên trong chẳng thấy gì, nhưng khi Lành nghiêng lọ, cả căn nhà thoảng mùi vỏ quýt. Bà bảo mình vừa nhớ tên ngọn núi, và sẽ mang một túi quýt từ bên kia dốc đến vào lần sau.` },
      { title: "Tấm biển chưa sơn", content: `Lành quyết định sơn tấm biển nhưng chưa chọn được tên. Cô mang cọ ra hiên, ngồi chờ mây lên. Khi tiếng chim trên đỉnh đồi im bặt, cô mở chiếc lọ. Bên trong có một mẩu giấy gấp tư, ghi một câu rất quen: nhớ để chén thứ hai trên bậc cửa.

Nét chữ là của cha cô. Ông mất trước khi cô chuyển tới làng này. Lành đặt giấy xuống, cố nghĩ đến lần cuối hai cha con uống trà cùng nhau. Cô không nhớ họ đã nói chuyện gì. Cô chỉ nhớ ông luôn đặt chén mình sang trái, để chỗ cho chiếc đĩa bánh ở giữa.

Cô pha một ấm, đặt một chén bên trái, một chén bên phải chiếc đĩa trống. Không có ai đến. Mây kéo đi và mặt trời đổ lên bậc cửa một vệt màu mật ong. Lành nhấc cọ, viết lên biển hai chữ Có trà. Lúc đó, ở đầu dốc có tiếng gọi hỏi quán đã mở chưa. Cô ra cửa nhìn xuống, thấy một người khách đang xách theo một túi quýt.` },
    ],
  },
  {
    title: "Người giữ đèn bến Vạc", slug: "nguoi-giu-den-ben-vac", author: "Tường Vân", genre: 2, completionStatus: "completed",
    description: "Ở bến Vạc, ngọn đèn cũ vẫn sáng sau giờ tắt. Người nhận ca trực phát hiện tín hiệu ấy có liên quan đến một cuốn sổ lâu ngày không ai mở.",
    chapters: [
      { title: "Ba lần chớp đèn", content: `Tín nhận ca trực đầu tiên vào một đêm gió thổi từ cửa biển. Trước khi về, người gác cũ dặn anh tắt ngọn đèn lúc mười một giờ, trừ khi có thuyền báo từ xa. Tín ghi lời dặn vào mặt trong bìa sổ, dưới tên mình và ngày bắt đầu làm việc.

Mười một giờ, anh kéo cần. Đèn trên mái tắt. Cùng lúc ấy, ở phía bờ bên kia có ba chớp đèn cách đều. Trên bản đồ bến, nơi đó không có đèn dẫn luồng, chỉ có một nhà kho đã ngừng sử dụng. Tín lấy ống nhòm, thấy một con thuyền thấp thoáng ở cửa lạch rồi mất hút sau hàng dừa nước.

Đến gần sáng, anh tìm thấy trong ngăn bàn một cuốn sổ có gáy bọc vải dầu. Trang đầu đã ố, nhưng các trang giữa ghi đều đặn một ký hiệu ba dấu chấm. Mỗi lần có ký hiệu ấy, ngày hôm sau bến đều ghi một sự kiện tưởng như không liên quan: nước dâng qua bậc thứ ba, ván sàn phía tây được thay, một chiếc thuyền đến muộn. Không có tên người báo. Tín đem sổ ra chỗ cửa, nơi trời đang bắt đầu sáng.` },
      { title: "Luồng nước cũ", content: `Buổi trưa, Tín hỏi một người bán lưới về nhà kho ở bờ bên kia. Người ấy nói từ khi bến đổi phao, thuyền không còn đi qua luồng cũ nữa. Nhà kho đóng cửa, nhưng một gia đình vẫn ở bên cạnh. Họ từng giúp kéo thuyền qua đoạn lạch hẹp trong mùa nước lên.

Tín chèo sang khi thủy triều rút. Trên bãi bùn anh nhìn thấy hai cọc tre đóng gần nhau, mỗi cọc có vết dây cọ nhẵn. Một người đàn ông tên Viễn ngồi vá lưới trước nhà. Anh ta nhìn cuốn sổ rồi đi vào lấy một chiếc đèn tay, chỉ cho Tín cách chớp. Ba lần nghĩa là dòng nước đang xiết về phía cọc chắn, đừng cho thuyền lớn rời bến.

Tín hỏi vì sao không gọi điện. Viễn đưa anh xem một chiếc điện thoại vỡ màn hình, nói nhà anh vẫn có sóng chập chờn và đèn thì chưa từng hết pin giữa chừng. Tín không biết bao năm qua đã có bao nhiêu người ở bến hiểu tín hiệu. Anh chỉ chắc rằng tối hôm sau sẽ có chuyến chở hàng qua vũng nước đó.` },
      { title: "Ghi vào sổ", content: `Đêm ấy, mưa đến trước giờ thuyền rời bến. Tín nhìn ra cửa lạch và đếm đủ ba chớp. Anh gọi người phụ trách chuyến, báo hoãn mười phút. Hai người cùng xuống mép nước, nhìn những vệt rác xoay gấp qua cọc tiêu. Thuyền trưởng gật đầu rồi cho bịt kín cửa khoang, dặn mọi người ngồi chờ.

Khi nước dịu, Tín bật lại đèn dẫn luồng. Chiếc thuyền chở hàng đi qua vũng an toàn. Bờ bên kia có một vệt sáng kéo dài rồi tắt. Anh chép vào sổ mới thời điểm nhận tín hiệu, tên người báo và quyết định hoãn chuyến. Ở cuối trang, anh để trống hai dòng dành cho người nhận ca kế tiếp góp thêm.

Sáng hôm sau, bộ phận quản lý bến gửi sang nhà Viễn một bộ đàm. Tín mang theo chiếc đèn tay đã được lau sạch lớp muối. Viễn bảo dùng bộ đàm thuận tiện hơn, nhưng vẫn cất đèn lên kệ cạnh cửa. Tín không nói gì. Anh xin Viễn chỉ lại cách chớp ba lần, rồi thử cho đến khi khoảng cách giữa các chớp đều nhau.` },
    ],
  },
] as const;
