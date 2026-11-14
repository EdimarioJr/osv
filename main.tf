provider "aws" {
  region = "sa-east-1"

  access_key = "test"
    secret_key = "test"

    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_requesting_account_id  = true
    s3_use_path_style           = true

    endpoints {
      ec2 = "http://localhost:4566"
      s3  = "http://localhost:4566"
    }
}

resource "aws_vpc" "my_vpc" {
  cidr_block = "181.240.0.0/16"
}

resource "aws_subnet" "osv_server_subnet" {
  vpc_id = aws_vpc.my_vpc.id
  cidr_block = "181.240.0.0/20"
  availability_zone = "sa-east-1a"
}

resource "aws_security_group" "osv_server_security" {
  name = "osv_server_security"
  vpc_id = aws_vpc.my_vpc.id
}

resource "aws_vpc_security_group_ingress_rule" "allow_http" {
  security_group_id = aws_security_group.osv_server_security.id
  cidr_ipv4         = aws_vpc.my_vpc.cidr_block
  from_port         = 80
  ip_protocol       = "tcp"
  to_port           = 80
}

resource "aws_vpc_security_group_egress_rule" "allow_egress_http" {
  security_group_id = aws_security_group.osv_server_security.id
  cidr_ipv4         = aws_vpc.my_vpc.cidr_block
  from_port         = 80
  ip_protocol       = "tcp"
  to_port           = 80
}

resource "aws_ebs_volume" "osv_volume" {
  availability_zone = "sa-east-1a"
  size              = 40
  type = "gp3"
}

resource "aws_instance" "osv_server" {
  ami                    = "ami-12345678"
  instance_type          = "t3.micro"
  subnet_id              = aws_subnet.osv_server_subnet.id
  vpc_security_group_ids = [aws_security_group.osv_server_security.id]
  tags = {
    Name = "Osv Server"
  }
}

resource "aws_volume_attachment" "osv_volume_attachment" {
  device_name = "/dev/sdf"
  volume_id   = aws_ebs_volume.osv_volume.id
  instance_id = aws_instance.osv_server.id
}


resource "aws_s3_bucket" "osv_front" {
  bucket = "osv-front-bucket"

}
