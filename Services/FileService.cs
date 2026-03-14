namespace LiveGenFormEngineServer.Services
{

    public interface IFileService
    {
        IEnumerable<FileSystemInfo> GetItems(string path);
        void CreateFolder(string path);
        Task UploadFileAsync(string path, IFormFile file);
        FileStream DownloadFile(string path);
        void Delete(string path);
        void Rename(string oldPath, string newPath);
        void Copy(string source, string destination);
        void Move(string source, string destination);
    }

    public class FileService : IFileService
    {
        public IEnumerable<FileSystemInfo> GetItems(string path)
        {
            var dir = new DirectoryInfo(path);
            return dir.GetFileSystemInfos();
        }

        public void CreateFolder(string path)
        {
            Directory.CreateDirectory(path);
        }

        public async Task UploadFileAsync(string path, IFormFile file)
        {
            var fullPath = Path.Combine(path, file.FileName);
            using var stream = new FileStream(fullPath, FileMode.Create);
            await file.CopyToAsync(stream);
        }

        public FileStream DownloadFile(string path)
        {
            return new FileStream(path, FileMode.Open, FileAccess.Read);
        }

        public void Delete(string path)
        {
            if (File.Exists(path))
                File.Delete(path);
            else if (Directory.Exists(path))
                Directory.Delete(path, true);
        }

        public void Rename(string oldPath, string newPath)
        {
            if (File.Exists(oldPath))
                File.Move(oldPath, newPath);
            else if (Directory.Exists(oldPath))
                Directory.Move(oldPath, newPath);
        }

        public void Copy(string source, string destination)
        {
            if (File.Exists(source))
                File.Copy(source, destination, true);
            else
                CopyDirectory(source, destination);
        }

        public void Move(string source, string destination)
        {
            Directory.Move(source, destination);
        }

        private void CopyDirectory(string source, string destination)
        {
            Directory.CreateDirectory(destination);
            foreach (var file in Directory.GetFiles(source))
                File.Copy(file, Path.Combine(destination, Path.GetFileName(file)));

            foreach (var dir in Directory.GetDirectories(source))
                CopyDirectory(dir, Path.Combine(destination, Path.GetFileName(dir)));
        }
    }

}
