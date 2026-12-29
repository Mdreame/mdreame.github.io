---
created: 2026-10-14
draft: false
publish: true
maturity: seed
---
#工具 #seed

# PicList 如何给文件重命名

除了使用 PicList 上传图片到图床以外，偶尔还希望上传其他格式文件，比如 mp3 格式文件。我的图片文件放在腾讯云 COS 中，为了防止盗刷，我会选择开启重命名功能。

使用如下格式：

```txt
{filename}-{md5}-{timestamp} 
```

其中三个字段分别是原文件名、md5 哈希值、时间戳。

针对文件则需要将后缀加入跳过处理的文件扩展名列表，这样能**实现文件重命名的同时而不压缩和转换格式**。

![[Pasted image 20261014191620.png]]