# Tubes-AKA_103022530035_103022500111
Tugas Besar AKA judul "Fitur urutkan film berdasarkan rating" menggunakan dataset fim Link: kaggle.com/datasets/rounakbanik/the-movies-dataset

Judul: Analisis Perbandingan Algortitma Merge Sort dan Insertion Sort dalam pengurutan Data Film Berdasarkan Vote Average pada The Movies Dataset.

Nama Anggota:
1.Muhammad Alif Adhwa - 103022530035
2.Dhiksa Raja Naraya Hakim - 103022500111

Deskripsi Studi Kasus
The Movies Dataset merupakan kumpulan data film yang memuat berbagai informasi, seperti judul film, genre, tanggal rilis, popularitas, jumlah suara, dan nilai rata-rata penilaian atau vote average. Dalam kumpulan data tersebut, pengguna mungkin mengalami kesulitan ketika ingin mencari dan mengurutkan film berdasarkan nilai rata-rata penilaian. Apabila jumlah data film semakin banyak, proses pengurutan secara manual tentu menjadi kurang efektif. Oleh karena itu, project ini dibuat untuk mengembangkan sebuah website yang dapat menampilkan dan mengurutkan data film berdasarkan nilai vote average. Pengurutan dilakukan menggunakan dua algoritma, yaitu Merge Sort dan Insertion Sort. Melalui website ini, pengguna juga dapat melihat perbandingan performa kedua algoritma berdasarkan waktu eksekusi dan jumlah perbandingan yang dilakukan terhadap berbagai ukuran data.

Deskripsi Dua Algoritma
A. Merge Sort
Merge Sort merupakan algoritma pengurutan yang menggunakan pendekatan Divide and Conquer. Algoritma ini bekerja dengan membagi kumpulan data menjadi beberapa bagian yang lebih kecil, mengurutkan setiap bagian, kemudian menggabungkannya kembali hingga seluruh data tersusun secara berurutan.

Kompleksitas waktu Merge Sort adalah:
- Best Case: (O(n log n))
- Average Case: (O(n log n))
- Worst Case: (O(n log n))
Merge Sort dipilih karena mampu menangani jumlah data yang besar dengan performa pengurutan yang relatif stabil. Hal ini relevan dengan studi kasus karena dataset film dapat memiliki ribuan hingga puluhan ribu data.

B. Insertion Sort
Insertion Sort merupakan algoritma pengurutan yang bekerja dengan mengambil satu elemen, kemudian membandingkannya dengan elemen sebelumnya untuk menentukan posisi yang tepat. Proses tersebut dilakukan secara berulang hingga seluruh data tersusun.

Kompleksitas waktu Insertion Sort adalah:
- Best Case: (O(n))
- Average Case: (O(n^2))
- Worst Case: (O(n^2))
Insertion Sort dipilih karena memiliki mekanisme yang sederhana dan mudah dipahami. Algoritma ini juga dapat bekerja dengan baik pada kumpulan data berukuran kecil atau data yang sudah hampir terurut. Dengan demikian, performanya dapat dibandingkan dengan Merge Sort untuk mengetahui perbedaan efisiensi keduanya.
